import { useEffect, useState } from "react";
import { formatRupiah } from "./utils/format";
import MyBookingsPage from "./pages/MyBookingsPage";

type Venue = {
  id: string;
  name: string;
  city: string;
  createdAt: string;
  owner: {
    id: string;
    name: string;
  };
};

type VenuesResponse = {
  venues: Venue[];
};

type Court = {
  name: string;
  id: string;
  createdAt: string;
  venue: {
    name: string;
    id: string;
  };
  pricePerHour: number;
  venueId: string;
};

type CourtsResponse = {
  courts: Court[];
};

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
  const [venues, setVenues] = useState<Venue[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);
  const [courts, setCourts] = useState<Court[]>([]);
  const [courtsError, setCourtsError] = useState<string | null>(null);
  const [isLoadingCourts, setIsLoadingCourts] = useState<boolean>(false);

  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [isLoginOpen, setIsLoginOpen] = useState<boolean>(false);
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");

  const [loginError, setLoginError] = useState<string | null>(null);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [name, setName] = useState<string>("");
  const [registerError, setRegisterError] = useState<string | null>(null);

  const [selectedCourtId, setSelectedCourtId] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<string>("");
  const [endTime, setEndTime] = useState<string>("");
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<"venues" | "my-bookings">(
    "venues",
  );

  const selectedVenue =
    venues.find((venue) => venue.id === selectedVenueId) ?? null;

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

  useEffect(() => {
    async function loadVenues() {
      try {
        const res = await fetch("http://localhost:3000/venues");

        if (!res.ok) {
          throw new Error("Gagal memuat daftar venue");
        }

        const data = (await res.json()) as VenuesResponse;
        setVenues(data.venues);
      } catch (err) {
        console.error("LOAD_VENUES_ERROR", err);
        setError("Gagal memuat daftar venue. Coba lagi.");
      }
    }

    loadVenues();
  }, []);

  useEffect(() => {
    if (!selectedVenueId) return;

    async function loadCourtsByVenueId() {
      setIsLoadingCourts(true);
      setCourtsError(null);
      setCourts([]);
      try {
        const res = await fetch(
          `http://localhost:3000/venues/${selectedVenueId}/courts`,
        );

        if (!res.ok) {
          throw new Error("Gagal memuat daftar courts");
        }

        const data = (await res.json()) as CourtsResponse;
        setCourts(data.courts);
      } catch (err) {
        console.error("LOAD_COURTS_ERROR", err);
        setCourtsError("Gagal memuat daftar courts.");
      } finally {
        setIsLoadingCourts(false);
      }
    }

    loadCourtsByVenueId();
  }, [selectedVenueId]);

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
      setCurrentUser(data.user);
      setIsLoginOpen(false);
      setPassword("");
    } catch (err) {
      console.error("FAILED_TO_LOGIN", err);
      setLoginError("Gagal login. Coba lagi.");
    }
  };

  const handleRegister = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setRegisterError(null);

    try {
      const res = await fetch("http://localhost:3000/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      if (!res.ok) {
        if (res.status === 422) {
          setRegisterError(
            "Input tidak valid. Name minimal 2 karakter, email valid, dan password minimal 8 karakter.",
          );
          return;
        }

        if (res.status === 400) {
          setRegisterError("Nama minimal 2 karakter.");
          return;
        }

        if (res.status === 409) {
          setRegisterError("Email sudah terdaftar");
          return;
        }

        throw new Error(`Register gagal: ${res.status}`);
      }

      setAuthMode("login");
      setName("");
      setPassword("");
    } catch (err) {
      console.error("FAILED_TO_REGISTER", err);
      setRegisterError("Gagal register. Coba lagi");
    }
  };

  const handleLogout = async () => {
    const res = await fetch("http://localhost:3000/auth/logout", {
      method: "POST",
      credentials: "include",
    });

    if (res.ok) {
      setCurrentUser(null);
    }
  };

  const handleBooking = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBookingError(null);
    setBookingSuccess(null);

    const startISO = startTime ? new Date(startTime).toISOString() : "";
    const endISO = endTime ? new Date(endTime).toISOString() : "";

    try {
      const res = await fetch("http://localhost:3000/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          courtId: selectedCourtId,
          startTime: startISO,
          endTime: endISO,
        }),
      });

      if (!res.ok) {
        if (
          res.status === 400 ||
          res.status === 401 ||
          res.status === 404 ||
          res.status === 409 ||
          res.status === 422
        ) {
          const data = await res.json();
          setBookingError(data.message);
          return;
        }

        throw new Error(`Gagal membuat booking: ${res.status}`);
      }

      const data = (await res.json()) as { message: string };
      setBookingSuccess(data.message);
    } catch (err) {
      console.error("FAILED_TO_BOOKING", err);
      setBookingError("Gagal membuat booking. Coba lagi.");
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
            <button
              type="button"
              onClick={() => {
                setActiveView("venues");
              }}
              className={`cursor-pointer ${
                activeView === "venues"
                  ? "border-b-2 border-black pb-1 text-black"
                  : "text-[#6B7280] hover:text-black"
              }`}
            >
              Book
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView("my-bookings");
              }}
              className={`cursor-pointer ${
                activeView === "my-bookings"
                  ? "border-b-2 border-black pb-1 text-black"
                  : "text-[#6B7280] hover:text-black"
              }`}
            >
              My Bookings
            </button>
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
              <button
                type="button"
                onClick={() => {
                  setIsLoginOpen(true);
                }}
                className="rounded-[2px] bg-black px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#111111]"
              >
                Log in
              </button>
            )}
          </div>
        </div>
      </header>

      {activeView === "venues" ? (
        <main className="mx-auto max-w-[1280px] px-8 py-10">
          <section className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="font-display text-[40px] font-bold leading-[44px] tracking-[-1px] lg:text-[48px] lg:leading-[52px] lg:tracking-[-1.2px]">
                Choose your
                <br />
                next venue
              </h1>
              <h2 className="font-display mt-6 text-[22px] font-semibold leading-[28px] tracking-[-0.3px]">
                Available venues
              </h2>
            </div>

            <div className="lg:col-span-5">
              <div className="flex items-stretch gap-2">
                <div className="flex flex-1 items-center gap-2.5 rounded-[2px] border border-[#E5E5E5] bg-white px-3.5 py-2.5">
                  <svg
                    className="h-4 w-4 shrink-0 text-[#6B7280]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Filter by city (e.g. Bandung)"
                    className="w-full bg-transparent text-[14px] text-black placeholder:text-[#6B7280] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  className="rounded-[2px] bg-black px-6 py-2.5 text-[14px] font-medium text-white hover:bg-[#111111]"
                >
                  Search
                </button>
              </div>
              <p className="mt-2.5 text-[13px] text-[#6B7280]">
                Select a venue to inspect courts and book an hourly slot.
              </p>
            </div>
          </section>

          <section className="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
              {error && (
                <p className="rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-[13px] text-black sm:col-span-3">
                  {error}
                </p>
              )}

              {venues.map((venue) => {
                const isSelected = venue.id === selectedVenueId;

                return (
                  <button
                    key={venue.id}
                    type="button"
                    onClick={() => {
                      setSelectedVenueId((prev) => (!prev ? venue.id : null));
                    }}
                    className={`cursor-pointer overflow-hidden rounded-[2px] border text-left transition-colors duration-[120ms] ease-out ${
                      isSelected
                        ? "border-black bg-black text-white"
                        : "border-[#E5E5E5] bg-white text-black hover:border-black"
                    }`}
                  >
                    <span className="flex aspect-square items-center justify-center bg-[#F3F4F6] p-6">
                      <svg
                        className="h-full w-full max-w-[120px] text-[#9CA3AF]"
                        viewBox="0 0 120 80"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <rect x="4" y="4" width="112" height="72" />
                        <line x1="60" y1="4" x2="60" y2="76" />
                        <circle cx="60" cy="40" r="10" />
                        <rect x="4" y="22" width="16" height="36" />
                        <rect x="100" y="22" width="16" height="36" />
                      </svg>
                    </span>
                    <span className="block p-4">
                      <span className="block text-[16px] font-semibold leading-[22px] tracking-[-0.1px]">
                        {venue.name}
                      </span>
                      <span
                        className={`mt-0.5 block text-[13px] ${
                          isSelected ? "text-[#D1D5DB]" : "text-[#6B7280]"
                        }`}
                      >
                        {venue.city}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {!selectedVenue ? (
              <aside className="rounded-[2px] border border-[#E5E5E5] bg-white p-6 lg:col-span-5">
                <p className="text-[14px] text-[#6B7280]">
                  Pilih venue di sebelah kiri untuk melihat daftar lapangan.
                </p>
              </aside>
            ) : (
              <aside className="rounded-[2px] border border-[#E5E5E5] bg-white p-6 lg:col-span-5">
                <div className="flex h-44 w-full items-center justify-center bg-[#F3F4F6] p-8">
                  <svg
                    className="h-full w-full max-w-[200px] text-[#9CA3AF]"
                    viewBox="0 0 160 80"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <rect x="4" y="4" width="152" height="72" />
                    <line x1="80" y1="4" x2="80" y2="76" />
                    <circle cx="80" cy="40" r="12" />
                    <rect x="4" y="20" width="22" height="40" />
                    <rect x="134" y="20" width="22" height="40" />
                  </svg>
                </div>

                <div className="mt-6 flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-[28px] font-bold leading-[34px] tracking-[-0.5px]">
                      {selectedVenue.name}
                    </h3>
                    <p className="mt-1 text-[14px] text-[#6B7280]">
                      {selectedVenue.city}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-[28px] font-bold leading-[34px] tracking-[-0.5px] tabular-nums">
                      {courts[0] ? formatRupiah(courts[0].pricePerHour) : "-"}
                    </p>
                    <p className="mt-1 text-[14px] text-[#6B7280]">per hour</p>
                  </div>
                </div>

                <hr className="my-6 border-[#E5E5E5]" />
                <form onSubmit={handleBooking}>
                  <div>
                    <p className="text-[13px] font-medium text-[#6B7280]">
                      Select a court
                    </p>

                    {isLoadingCourts && (
                      <p className="mt-3 text-[14px] text-[#6B7280]">
                        Memuat daftar lapangan...
                      </p>
                    )}

                    {!isLoadingCourts && courtsError && (
                      <p className="mt-3 rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-[13px] text-black">
                        {courtsError}
                      </p>
                    )}

                    {!isLoadingCourts &&
                      !courtsError &&
                      courts.length === 0 && (
                        <p className="mt-3 text-[14px] text-[#6B7280]">
                          Belum ada lapangan di venue ini.
                        </p>
                      )}

                    {!isLoadingCourts && !courtsError && courts.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {courts.map((court) => {
                          const isCourtSelected = court.id === selectedCourtId;

                          return (
                            <button
                              key={court.id}
                              type="button"
                              onClick={() => {
                                setSelectedCourtId((prev) =>
                                  !prev ? court.id : null,
                                );
                              }}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-[2px] border px-4 py-3 text-left transition-colors duration-[120ms] ease-out ${
                                isCourtSelected
                                  ? "border-black bg-black text-white"
                                  : "border-[#E5E5E5] bg-white text-black hover:border-black"
                              }`}
                            >
                              <span className="text-[14px] font-medium">
                                {court.name}
                              </span>
                              <span
                                className={`text-[13px] tabular-nums ${
                                  isCourtSelected
                                    ? "text-[#D1D5DB]"
                                    : "text-[#6B7280]"
                                }`}
                              >
                                {formatRupiah(court.pricePerHour)} / hour
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="booking-start"
                        className="block text-[13px] font-medium text-black"
                      >
                        Start time
                      </label>
                      <input
                        id="booking-start"
                        type="datetime-local"
                        value={startTime}
                        onChange={(e) => {
                          setStartTime(e.target.value);
                        }}
                        className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3 py-2 text-[14px] text-black focus:border-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="booking-end"
                        className="block text-[13px] font-medium text-black"
                      >
                        End time
                      </label>
                      <input
                        id="booking-end"
                        type="datetime-local"
                        value={endTime}
                        onChange={(e) => {
                          setEndTime(e.target.value);
                        }}
                        className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3 py-2 text-[14px] text-black focus:border-black focus:outline-none"
                      />
                    </div>
                  </div>

                  {bookingError && (
                    <p className="mt-4 rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] text-black">
                      {bookingError}
                    </p>
                  )}

                  {bookingSuccess && (
                    <p className="mt-4 rounded-[2px] border border-black bg-white px-3.5 py-2.5 text-[13px] text-black">
                      {bookingSuccess}
                    </p>
                  )}

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      className="rounded-[2px] border border-[#E5E5E5] bg-white px-4 py-3 text-[14px] font-medium text-black hover:border-black"
                    >
                      View courts
                    </button>
                    <button
                      type="submit"
                      className="cursor-pointer rounded-[2px] bg-black px-4 py-3 text-[14px] font-medium text-white hover:bg-[#111111]"
                    >
                      Book now
                    </button>
                  </div>
                </form>
              </aside>
            )}
          </section>
        </main>
      ) : (
        <MyBookingsPage />
      )}

      {isLoginOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-[2px] border border-[#E5E5E5] bg-white p-8">
            <div className="flex gap-6 border-b border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setLoginError(null);
                }}
                className={`cursor-pointer pb-3 text-[14px] font-medium transition-colors duration-[120ms] ease-out ${
                  authMode === "login"
                    ? "border-b-2 border-black text-black"
                    : "text-[#6B7280] hover:text-black"
                }`}
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setRegisterError(null);
                }}
                className={`cursor-pointer pb-3 text-[14px] font-medium transition-colors duration-[120ms] ease-out ${
                  authMode === "register"
                    ? "border-b-2 border-black text-black"
                    : "text-[#6B7280] hover:text-black"
                }`}
              >
                Register
              </button>
            </div>

            {authMode === "login" ? (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                {loginError && (
                  <p className="rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] text-black">
                    {loginError}
                  </p>
                )}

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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[14px] text-black focus:border-black focus:outline-none"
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
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[14px] text-black focus:border-black focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoginOpen(false);
                      setLoginError(null);
                    }}
                    className="rounded-[2px] border border-[#E5E5E5] bg-white px-4 py-2.5 text-[14px] font-medium text-black hover:border-black"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-[2px] bg-black px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#111111]"
                  >
                    Log in
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="mt-6 space-y-4">
                {registerError && (
                  <p className="rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5 text-[13px] text-black">
                    {registerError}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="register-name"
                    className="block text-[13px] font-medium text-black"
                  >
                    Name
                  </label>
                  <input
                    id="register-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                    }}
                    className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[14px] text-black focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="register-email"
                    className="block text-[13px] font-medium text-black"
                  >
                    Email
                  </label>
                  <input
                    id="register-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[14px] text-black focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="register-password"
                    className="block text-[13px] font-medium text-black"
                  >
                    Password
                  </label>
                  <input
                    id="register-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[14px] text-black focus:border-black focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoginOpen(false);
                      setLoginError(null);
                      setRegisterError(null);
                    }}
                    className="rounded-[2px] border border-[#E5E5E5] bg-white px-4 py-2.5 text-[14px] font-medium text-black hover:border-black"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-[2px] bg-black px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#111111]"
                  >
                    Register
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
