import api from "@/services/api";
import { createAsyncThunk } from "@reduxjs/toolkit";
import { AxiosError } from "axios";
import type {
  TBooking,
  TCreateBooking,
  TSearchPage,
  TSearchParams,
  TSegmentUsage,
} from "../validations/booking.validations";

type Rejected = { rejectValue: { code?: string; message: string } };

const fail = (
  error: unknown,
  fallback: string,
): { code?: string; message: string } => {
  if (error instanceof AxiosError) {
    return {
      code: error.response?.data?.code,
      message: error.response?.data?.message || fallback,
    };
  }
  return { message: fallback };
};

export const searchRides = createAsyncThunk<
  TSearchPage & { append: boolean },
  TSearchParams,
  Rejected
>("booking/search", async (p, { rejectWithValue }) => {
  try {
    const response = await api.get("/api/ride/search", {
      params: {
        pickupLat: p.pickup.lat,
        pickupLng: p.pickup.lng,
        dropLat: p.drop.lat,
        dropLng: p.drop.lng,
        windowStart: p.windowStart,
        windowEnd: p.windowEnd,
        seats: p.seats,
        maxDistanceKm: p.maxDistanceKm,
        offset: p.offset,
        limit: p.limit,
      },
    });
    return { ...(response.data.data as TSearchPage), append: p.offset > 0 };
  } catch (error) {
    return rejectWithValue(fail(error, "Search failed"));
  }
});

export const createBooking = createAsyncThunk<
  { booking: TBooking; message: string },
  TCreateBooking,
  Rejected
>(
  "booking/create",
  async ({ idempotencyKey, ...body }, { rejectWithValue }) => {
    try {
      const response = await api.post("/api/booking", body, {
        headers: { "Idempotency-Key": idempotencyKey },
      });
      return { booking: response.data.data, message: response.data.message };
    } catch (error) {
      return rejectWithValue(fail(error, "Booking failed"));
    }
  },
);

export const getMyBookings = createAsyncThunk<TBooking[], void, Rejected>(
  "booking/mine",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/api/booking/mine");
      return response.data.data;
    } catch (error) {
      return rejectWithValue(fail(error, "Could not load your bookings"));
    }
  },
);

export const cancelBooking = createAsyncThunk<
  TBooking,
  { id: string },
  Rejected
>("booking/cancel", async ({ id }, { rejectWithValue }) => {
  try {
    const response = await api.post(`/api/booking/${id}/cancel`);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(fail(error, "Could not cancel the booking"));
  }
});

export const getRideRequests = createAsyncThunk<
  { rideId: string; bookings: TBooking[] },
  { rideId: string },
  Rejected
>("booking/rideRequests", async ({ rideId }, { rejectWithValue }) => {
  try {
    const response = await api.get(`/api/ride/${rideId}/requests`);
    return { rideId, bookings: response.data.data };
  } catch (error) {
    return rejectWithValue(fail(error, "Could not load requests"));
  }
});

export const getSegmentUsage = createAsyncThunk<
  TSegmentUsage,
  { rideId: string },
  Rejected
>("booking/segments", async ({ rideId }, { rejectWithValue }) => {
  try {
    const response = await api.get(`/api/ride/${rideId}/segments`);
    return response.data.data;
  } catch (error) {
    return rejectWithValue(fail(error, "Could not load seat usage"));
  }
});

const decide = (action: "accept" | "reject") =>
  createAsyncThunk<TBooking, { id: string }, Rejected>(
    `booking/${action}`,
    async ({ id }, { rejectWithValue }) => {
      try {
        const response = await api.post(`/api/booking/${id}/${action}`);
        return response.data.data;
      } catch (error) {
        return rejectWithValue(fail(error, `Could not ${action} the request`));
      }
    },
  );
export const acceptBooking = decide("accept");
export const rejectBooking = decide("reject");
