import "express-session";

declare module "express-session" {
  interface SessionData {
    isAdmin?: boolean;
  }
}

declare global {
  namespace Express {
    interface Request {
      manager?: {
        id: number;
        email: string;
        isSuperAdmin: boolean;
      };
    }
  }
}
