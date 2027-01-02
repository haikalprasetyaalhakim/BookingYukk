import { useState } from "react";
import { Link, useNavigate } from "react-router";

type UserRole = "CUSTOMER" | "VENDOR" | "ADMIN";

type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

type UserResponse = {
  user: User;
};

type LoginPageProps = {
  onLoginSuccess: (user: User) => void;
};

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [loginError, setLoginError] = useState<string | null>(null);

  const navigate = useNavigate();

  const handleLogin = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoginError(null);

    try {
      const res = await fetch("http://localhost:3000/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          setLoginError("Email atau password salah");
          return;
        }

        if (res.status === 422) {
          setLoginError("Email dan password wajib diisi.");
          return;
        }

        throw new Error(`Login gagal: ${res.status}`);
      }

      const data = (await res.json()) as UserResponse;
      onLoginSuccess(data.user);
      setPassword("");

      navigate("/");
    } catch (err) {
      console.error("FAILED_TO_LOGIN", err);
      setLoginError("Gagal login. Coba lagi.");
    }
  };

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-[400px] rounded-[2px] border border-[#E5E5E5] bg-white p-8">
        <h1 className="font-display text-[28px] font-bold leading-[34px] tracking-[-0.5px] text-black">
          Log in
        </h1>
        <p className="mt-1.5 text-[13px] text-[#6B7280]">
          Enter your email and password to continue.
        </p>

        {loginError && (
          <div className="mt-5 flex items-center gap-2 rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] text-black">
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{loginError}</span>
          </div>
        )}

        <form className="mt-6 space-y-4" onSubmit={handleLogin}>
          <div>
            <label
              htmlFor="login-email"
              className="block text-[13px] font-medium text-black"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[14px] text-black placeholder:text-[#9CA3AF] focus:border-black focus:outline-none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-[13px] font-medium text-black"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[14px] text-black focus:border-black focus:outline-none"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="w-full cursor-pointer rounded-[2px] bg-black px-4 py-2.5 text-[14px] font-medium text-white transition-colors duration-[120ms] ease-out hover:bg-[#111111]"
          >
            Log in
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-[#6B7280]">
          Don&apos;t have an account?{" "}
          <Link
            to="/register"
            className="font-medium text-black underline underline-offset-4 hover:text-[#111111]"
          >
            Register
          </Link>
        </p>
      </div>
    </main>
  );
}
