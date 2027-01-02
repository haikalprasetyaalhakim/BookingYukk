import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes } from "react-router";
import MyBookingsPage from "./pages/MyBookingsPage";
import VenuesPage from "./pages/VenuesPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";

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

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    async function getCurrentUser() {
      const res = await fetch("http://localhost:3000/auth/me", {
        credentials: "include",
      });

      if (res.ok) {
        const data = (await res.json()) as UserResponse;
        setCurrentUser(data.user);
      }
    }

    getCurrentUser();
  }, []);

  const handleLogout = async () => {
    const res = await fetch("http://localhost:3000/auth/logout", {
      method: "POST",
      credentials: "include",
    });

    if (res.ok) {
      setCurrentUser(null);
    }
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <header className="border-b border-[#E5E5E5]">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-8">
          <div className="flex items-center gap-2.5">
            <span className="h-3.5 w-3.5 bg-black" />
            <span className="text-[15px] font-bold tracking-tight">
              BookingYukk
            </span>
          </div>

          <nav className="flex items-center gap-8 text-[14px] font-medium">
            <a href="#" className="text-[#6B7280] hover:text-black">
              Home
            </a>
            <NavLink
              to="/"
              className={({ isActive }) =>
                isActive
                  ? "border-b-2 border-black pb-1 text-black"
                  : "text-[#6B7280] hover:text-black"
              }
            >
              Book
            </NavLink>
            <NavLink
              to="/my-bookings"
              className={({ isActive }) =>
                isActive
                  ? "border-b-2 border-black pb-1 text-black"
                  : "text-[#6B7280] hover:text-black"
              }
            >
              My Bookings
            </NavLink>
            <a href="#" className="text-[#6B7280] hover:text-black">
              Profile
            </a>
          </nav>

          <div className="flex items-center gap-4">
            {currentUser ? (
              <>
                <span className="text-[14px] font-medium text-black">
                  {currentUser.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-[2px] border border-[#E5E5E5] bg-white px-4 py-1.5 text-[13px] font-medium text-black hover:border-black"
                >
                  Log out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="rounded-[2px] bg-black px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#111111]"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<VenuesPage />} />
        <Route path="/my-bookings" element={<MyBookingsPage />} />
        <Route
          path="/login"
          element={
            <LoginPage
              onLoginSuccess={(userData) => setCurrentUser(userData)}
            />
          }
        />
        <Route path="/register" element={<RegisterPage />} />
      </Routes>
    </div>
  );
}
