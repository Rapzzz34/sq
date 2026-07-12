import type { Request, Response, NextFunction } from "express";
import type { UserRole } from "@workspace/db";

declare module "express-session" {
  interface SessionData {
    userId: number;
    username: string;
    role: UserRole;
    status: string;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.session?.userId) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const userRole = req.session.role as UserRole;
    if (!roles.includes(userRole)) {
      res.status(403).json({ error: "Insufficient permissions" });
      return;
    }
    next();
  };
}

export function requireMember(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  const allowedRoles: UserRole[] = ["member", "moderator", "admin", "owner"];
  if (!allowedRoles.includes(req.session.role as UserRole)) {
    res
      .status(403)
      .json({
        error:
          req.session.role === "pending"
            ? "Your account is pending approval"
            : "Insufficient permissions",
      });
    return;
  }
  next();
}
