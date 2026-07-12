import { Router } from "express";
import bcrypt from "bcrypt";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { normalizeCharacter } from "../lib/character.js";
import { parseTikTokUrl, isValidTikTokUrl } from "../lib/tiktok.js";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

const USERNAME_RE = /^[a-zA-Z0-9_]{4,20}$/;
const SALT_ROUNDS = 12;

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { username, password, confirmPassword, tiktokUrl, characterName } =
    req.body ?? {};

  // Validate required fields
  if (
    !username ||
    !password ||
    !confirmPassword ||
    !tiktokUrl ||
    !characterName
  ) {
    res.status(400).json({ error: "Semua field wajib diisi" });
    return;
  }

  // Username rules
  if (!USERNAME_RE.test(username)) {
    res.status(400).json({
      error:
        "Username harus 4-20 karakter, hanya huruf, angka, dan underscore",
    });
    return;
  }

  // Password rules
  if (password.length < 8) {
    res.status(400).json({ error: "Password minimal 8 karakter" });
    return;
  }

  // Confirm password
  if (password !== confirmPassword) {
    res.status(400).json({ error: "Password dan konfirmasi password tidak sama" });
    return;
  }

  // TikTok URL
  if (!isValidTikTokUrl(tiktokUrl)) {
    res.status(400).json({
      error:
        "Link TikTok tidak valid. Contoh: https://www.tiktok.com/@username",
    });
    return;
  }

  const parsed = parseTikTokUrl(tiktokUrl);

  // Character name
  const charName = String(characterName).trim();
  if (!charName) {
    res.status(400).json({ error: "Character Name wajib diisi" });
    return;
  }

  const characterNormalized = normalizeCharacter(charName);

  if (!characterNormalized) {
    res
      .status(400)
      .json({ error: "Character Name tidak valid (harus mengandung huruf)" });
    return;
  }

  // Check username uniqueness
  const existingUser = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.username, username.toLowerCase()))
    .limit(1);

  if (existingUser.length > 0) {
    res.status(409).json({ error: "Username sudah digunakan" });
    return;
  }

  // Check character uniqueness
  const existingChar = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.characterNormalized, characterNormalized))
    .limit(1);

  if (existingChar.length > 0) {
    res.status(409).json({
      error:
        "Character Name sudah digunakan (termasuk variasi huruf/simbol yang sama)",
    });
    return;
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Insert user
  const [newUser] = await db
    .insert(usersTable)
    .values({
      username: username.toLowerCase(),
      passwordHash,
      tiktokUrl: parsed!.url,
      tiktokUsername: parsed!.username ?? undefined,
      characterName: charName,
      characterNormalized,
      role: "pending",
      status: "pending",
    })
    .returning();

  // Set session
  req.session.userId = newUser.id;
  req.session.username = newUser.username;
  req.session.role = newUser.role;
  req.session.status = newUser.status;

  res.status(201).json({
    user: formatUser(newUser),
    message: "Pendaftaran berhasil. Tunggu persetujuan Owner.",
  });
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { username, password, rememberMe } = req.body ?? {};

  if (!username || !password) {
    res.status(400).json({ error: "Username dan password wajib diisi" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, username.toLowerCase()))
    .limit(1);

  if (!user) {
    res.status(401).json({ error: "Username atau password salah" });
    return;
  }

  const passwordMatch = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatch) {
    res.status(401).json({ error: "Username atau password salah" });
    return;
  }

  if (user.status === "banned") {
    res.status(401).json({
      error: `Akun kamu telah di-ban${user.bannedReason ? `: ${user.bannedReason}` : ""}`,
    });
    return;
  }

  if (user.status === "rejected") {
    res.status(401).json({ error: "Pendaftaran kamu telah ditolak" });
    return;
  }

  if (
    user.status === "suspended" &&
    user.suspendedUntil &&
    user.suspendedUntil > new Date()
  ) {
    res.status(401).json({
      error: `Akun kamu di-suspend hingga ${user.suspendedUntil.toLocaleDateString("id-ID")}`,
    });
    return;
  }

  // Extended session for "remember me"
  if (rememberMe) {
    req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
  }

  req.session.userId = user.id;
  req.session.username = user.username;
  req.session.role = user.role;
  req.session.status = user.status;

  res.json({
    user: formatUser(user),
    message: "Login berhasil",
  });
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ message: "Logout berhasil" });
  });
});

// POST /api/auth/logout-all
router.post("/logout-all", requireAuth, async (req, res) => {
  const userId = req.session.userId!;

  // Destroy current session then clear all sessions for this user from DB
  req.session.destroy(async () => {
    res.clearCookie("connect.sid");
    // Delete all sessions that contain this userId from the session table
    // (connect-pg-simple stores sessions as JSON; we filter by sess->>'userId')
    await db.execute(
      sql`DELETE FROM session WHERE sess->>'userId' = ${userId.toString()}`,
    );
    res.json({ message: "Semua sesi berhasil di-logout" });
  });
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId!))
    .limit(1);

  if (!user) {
    req.session.destroy(() => {});
    res.status(401).json({ error: "User tidak ditemukan" });
    return;
  }

  // Update session role/status in case it changed
  req.session.role = user.role;
  req.session.status = user.status;

  res.json(formatUser(user));
});

function formatUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    username: user.username,
    characterName: user.characterName,
    tiktokUrl: user.tiktokUrl,
    tiktokUsername: user.tiktokUsername ?? null,
    role: user.role,
    status: user.status,
    joinedAt: user.createdAt.toISOString(),
  };
}

export default router;
export { formatUser };
