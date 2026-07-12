import { Router } from "express";
import bcrypt from "bcrypt";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, and, ne, sql } from "drizzle-orm";
import { requireRole } from "../middlewares/auth.js";
import { normalizeCharacter } from "../lib/character.js";
import { parseTikTokUrl, isValidTikTokUrl } from "../lib/tiktok.js";
import { formatUser } from "./auth.js";

const router = Router();
const SALT_ROUNDS = 12;

// All admin routes require owner or admin role
// Approve/Reject/Ban/Suspend/Reset/Edit = Owner only
// List = Owner or Admin

// GET /api/admin/users
router.get(
  "/users",
  requireRole("owner", "admin"),
  async (req, res) => {
    const { status, role } = req.query as {
      status?: string;
      role?: string;
    };

    let query = db.select().from(usersTable);
    const conditions = [];

    if (status) {
      conditions.push(eq(usersTable.status, status as "pending" | "active" | "banned" | "suspended" | "rejected"));
    }
    if (role) {
      conditions.push(eq(usersTable.role, role as "guest" | "pending" | "member" | "moderator" | "admin" | "owner"));
    }

    const users = conditions.length
      ? await query.where(and(...conditions))
      : await query;

    res.json(
      users.map((u) => ({
        ...formatUser(u),
        bannedAt: u.bannedAt?.toISOString() ?? null,
        bannedReason: u.bannedReason ?? null,
        suspendedUntil: u.suspendedUntil?.toISOString() ?? null,
      })),
    );
  },
);

// POST /api/admin/users/:id/approve
router.post(
  "/users/:id/approve",
  requireRole("owner"),
  async (req, res) => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID tidak valid" });
      return;
    }

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User tidak ditemukan" });
      return;
    }

    await db
      .update(usersTable)
      .set({ status: "active", role: "member", updatedAt: new Date() })
      .where(eq(usersTable.id, id));

    res.json({ message: `${user.username} telah disetujui sebagai Member` });
  },
);

// POST /api/admin/users/:id/reject
router.post(
  "/users/:id/reject",
  requireRole("owner"),
  async (req, res) => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID tidak valid" });
      return;
    }

    const reason = req.body?.reason ?? null;

    const [user] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User tidak ditemukan" });
      return;
    }

    await db
      .update(usersTable)
      .set({ status: "rejected", bannedReason: reason, updatedAt: new Date() })
      .where(eq(usersTable.id, id));

    res.json({ message: `Pendaftaran ${user.username} telah ditolak` });
  },
);

// POST /api/admin/users/:id/ban
router.post(
  "/users/:id/ban",
  requireRole("owner"),
  async (req, res) => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID tidak valid" });
      return;
    }

    // Owner cannot ban themselves
    if (id === req.session.userId) {
      res.status(400).json({ error: "Tidak bisa mem-ban diri sendiri" });
      return;
    }

    const reason = req.body?.reason ?? null;

    const [user] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User tidak ditemukan" });
      return;
    }

    await db
      .update(usersTable)
      .set({
        status: "banned",
        bannedAt: new Date(),
        bannedReason: reason,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, id));

    // Invalidate their sessions
    await db.execute(
      sql`DELETE FROM session WHERE sess->>'userId' = ${id.toString()}`,
    );

    res.json({ message: `${user.username} telah di-ban` });
  },
);

// POST /api/admin/users/:id/suspend
router.post(
  "/users/:id/suspend",
  requireRole("owner"),
  async (req, res) => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID tidak valid" });
      return;
    }

    const { suspendedUntil, reason } = req.body ?? {};

    if (!suspendedUntil) {
      res.status(400).json({ error: "Tanggal suspend wajib diisi" });
      return;
    }

    const suspendDate = new Date(suspendedUntil);
    if (isNaN(suspendDate.getTime()) || suspendDate <= new Date()) {
      res
        .status(400)
        .json({ error: "Tanggal suspend harus di masa mendatang" });
      return;
    }

    const [user] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User tidak ditemukan" });
      return;
    }

    await db
      .update(usersTable)
      .set({
        status: "suspended",
        suspendedUntil: suspendDate,
        suspendedReason: reason ?? null,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, id));

    res.json({
      message: `${user.username} di-suspend hingga ${suspendDate.toLocaleDateString("id-ID")}`,
    });
  },
);

// POST /api/admin/users/:id/reset-password
router.post(
  "/users/:id/reset-password",
  requireRole("owner"),
  async (req, res) => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID tidak valid" });
      return;
    }

    const { newPassword } = req.body ?? {};

    if (!newPassword || newPassword.length < 8) {
      res
        .status(400)
        .json({ error: "Password baru minimal 8 karakter" });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

    const [user] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User tidak ditemukan" });
      return;
    }

    await db
      .update(usersTable)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(usersTable.id, id));

    // Invalidate their sessions so they must re-login with new password
    await db.execute(
      sql`DELETE FROM session WHERE sess->>'userId' = ${id.toString()}`,
    );

    res.json({ message: `Password ${user.username} berhasil direset` });
  },
);

// PATCH /api/admin/users/:id/character
router.patch(
  "/users/:id/character",
  requireRole("owner"),
  async (req, res) => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID tidak valid" });
      return;
    }

    const { characterName } = req.body ?? {};
    if (!characterName || !String(characterName).trim()) {
      res.status(400).json({ error: "Character Name wajib diisi" });
      return;
    }

    const charName = String(characterName).trim();
    const characterNormalized = normalizeCharacter(charName);

    if (!characterNormalized) {
      res
        .status(400)
        .json({ error: "Character Name tidak valid" });
      return;
    }

    // Check conflict (exclude self)
    const existing = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(
        and(
          eq(usersTable.characterNormalized, characterNormalized),
          ne(usersTable.id, id),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      res
        .status(409)
        .json({ error: "Character Name sudah digunakan oleh user lain" });
      return;
    }

    await db
      .update(usersTable)
      .set({ characterName: charName, characterNormalized, updatedAt: new Date() })
      .where(eq(usersTable.id, id));

    res.json({ message: "Character Name berhasil diperbarui" });
  },
);

// PATCH /api/admin/users/:id/tiktok
router.patch(
  "/users/:id/tiktok",
  requireRole("owner"),
  async (req, res) => {
    const id = parseInt(String(req.params.id), 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "ID tidak valid" });
      return;
    }

    const { tiktokUrl } = req.body ?? {};
    if (!tiktokUrl) {
      res.status(400).json({ error: "Link TikTok wajib diisi" });
      return;
    }

    if (!isValidTikTokUrl(tiktokUrl)) {
      res
        .status(400)
        .json({ error: "Link TikTok tidak valid" });
      return;
    }

    const parsed = parseTikTokUrl(tiktokUrl);

    await db
      .update(usersTable)
      .set({
        tiktokUrl: parsed!.url,
        tiktokUsername: parsed!.username ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, id));

    res.json({ message: "TikTok berhasil diperbarui" });
  },
);

export default router;
