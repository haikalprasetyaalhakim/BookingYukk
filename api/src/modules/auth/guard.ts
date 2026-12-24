import { getUserBySessionToken } from "./service";

type CookieStore = {
  session?: {
    value: unknown;
  };
};

export async function requireAuth(cookie: CookieStore) {
  const token = cookie.session?.value;

  if (typeof token !== "string" || token.length === 0) {
    return {
      ok: false as const,
      status: 401 as const,
      message: "Belum login",
    };
  }

  const user = await getUserBySessionToken(token);

  if (!user) {
    return {
      ok: false as const,
      status: 401 as const,
      message: "Sesi tidak valid",
    };
  }

  return {
    ok: true as const,
    user,
  };
}

export async function requireVendor(
  cookie: CookieStore,
  forbiddenMessage: string,
) {
  const auth = await requireAuth(cookie);

  if (!auth.ok) {
    return auth;
  }

  if (auth.user.role !== "VENDOR") {
    return {
      ok: false as const,
      status: 403 as const,
      message: forbiddenMessage,
    };
  }

  return auth;
}
