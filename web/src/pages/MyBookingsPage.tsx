import { useEffect, useState } from "react";
import { formatDateTime, formatRupiah } from "../utils/format";

type Booking = {
  status: "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED";
  startTime: string;
  endTime: string;
  id: string;
  createdAt: Date;
  court: {
    id: string;
    name: string;
    pricePerHour: number;
    venue: {
      id: string;
      name: string;
      city: string;
    };
  };
  totalPrice: number;
};

type BookingsResponse = {
  bookings: Booking[];
};

export default function MyBookingsPage() {
  const [myBookings, setMyBookings] = useState<Booking[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [bookingsError, setBookingsError] = useState<string | null>(null);

  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    async function listMyBookings() {
      try {
        setIsLoading(true);
        setBookingsError(null);
        const res = await fetch("http://localhost:3000/bookings/me", {
          credentials: "include",
        });

        if (!res.ok) {
          if (res.status === 401) {
            const data = (await res.json()) as { message: string };
            setBookingsError(data.message);
            return;
          }

          throw new Error(`Gagal memuat daftar bookings: ${res.status}`);
        }

        const data = (await res.json()) as BookingsResponse;
        setMyBookings(data.bookings);
      } catch (err) {
        console.error("GAGAL_LOAD_DATA_BOOKINGS", err);
        setBookingsError("Gagal memuat daftar bookings.");
      } finally {
        setIsLoading(false);
      }
    }

    listMyBookings();
  }, []);

  const handleCancelBooking = async (bookingId: string) => {
    setCancelError(null);
    try {
      const res = await fetch(
        `http://localhost:3000/bookings/${bookingId}/cancel`,
        {
          method: "POST",
          credentials: "include",
        },
      );

      if (!res.ok) {
        if (
          res.status === 401 ||
          res.status === 403 ||
          res.status === 404 ||
          res.status === 409 ||
          res.status === 400 ||
          res.status === 422
        ) {
          const data = (await res.json()) as { message: string };
          setCancelError(data.message);
          return;
        }

        throw new Error(`Gagal melakukan cancel booking: ${res.status}`);
      }

      const data = (await res.json()) as {
        message: string;
        booking: Booking & { updatedAt: string };
      };
      setMyBookings((prev) =>
        prev.map((booking) =>
          booking.id === data.booking.id
            ? { ...booking, status: data.booking.status }
            : booking,
        ),
      );
    } catch (err) {
      console.error("FAILED_TO_CANCEL_BOOKING", err);
      setCancelError("Gagal melakukan cancel booking. Silahkan coba lagi.");
    }
  };

  const handlePayBooking = async (bookingId: string) => {
    const res = await fetch("http://localhost:3000/payments", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ bookingId }),
    });

    const data = await res.json();
    console.log(res.status);
    console.log(data);

    if (res.ok) {
      if (data?.payment?.paymentUrl) {
        window.location.href = data.payment.paymentUrl;
      }
    }
  };

  return (
    <main className="mx-auto max-w-[1280px] px-8 py-10">
      <h1 className="font-display text-[32px] font-bold leading-[38px] tracking-[-0.8px]">
        My Bookings
      </h1>

      {isLoading && (
        <p className="mt-6 text-[14px] text-[#6B7280]">
          Memuat daftar booking...
        </p>
      )}

      {!isLoading && bookingsError && (
        <p className="mt-6 rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-[13px] text-black">
          {bookingsError}
        </p>
      )}

      {cancelError && (
        <p className="mt-4 rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-[13px] text-black">
          {cancelError}
        </p>
      )}

      {!isLoading && !bookingsError && myBookings.length === 0 && (
        <p className="mt-6 rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-6 text-[14px] text-[#6B7280]">
          Belum ada booking.
        </p>
      )}

      {!isLoading && !bookingsError && myBookings.length > 0 && (
        <div className="mt-6 space-y-3">
          {myBookings.map((booking) => (
            <article
              key={booking.id}
              className="flex flex-col gap-4 rounded-[2px] border border-[#E5E5E5] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16px] font-semibold text-black">
                    {booking.court.venue.name}
                  </h2>
                  <span className="text-[14px] text-[#6B7280]">
                    · {booking.court.name}
                  </span>
                </div>

                <p className="text-[13px] text-[#6B7280]">
                  {booking.court.venue.city}
                </p>

                <p className="text-[13px] tabular-nums text-black">
                  {formatDateTime(booking.startTime)} —{" "}
                  {formatDateTime(booking.endTime)}
                </p>
              </div>

              <div className="flex flex-col items-start gap-2 sm:items-end">
                <span className="rounded-[2px] border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-1 text-[12px] font-medium text-black">
                  {booking.status}
                </span>
                <p className="text-[15px] font-semibold tabular-nums text-black">
                  {formatRupiah(booking.totalPrice)}
                </p>
                <div className="flex items-center gap-2">
                  {booking.status !== "CANCELLED" && (
                    <button
                      type="button"
                      onClick={() => {
                        handleCancelBooking(booking.id);
                      }}
                      className="cursor-pointer rounded-[2px] border border-[#E5E5E5] bg-white px-3 py-1.5 text-[12px] font-medium text-black transition-colors duration-[120ms] ease-out hover:border-black"
                    >
                      Cancel
                    </button>
                  )}
                  {booking.status === "PENDING_PAYMENT" && (
                    <button
                      type="button"
                      onClick={() => {
                        handlePayBooking(booking.id);
                      }}
                      className="cursor-pointer rounded-[2px] bg-black px-3 py-1.5 text-[12px] font-medium text-white transition-colors duration-[120ms] ease-out hover:bg-[#111111]"
                    >
                      Pay now
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
