import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type {
  TBooking,
  TSearchResult,
  TSegmentUsage,
} from "../validations/booking.validations";
import {
  acceptBooking,
  cancelBooking,
  createBooking,
  getMyBookings,
  getRideRequests,
  getSegmentUsage,
  rejectBooking,
  searchRides,
} from "./booking.thunk";

export interface TBookingState {
  searching: boolean;
  searchError: string | null;
  results: TSearchResult[];
  hasMore: boolean;
  mine: TBooking[];
  mineLoading: boolean;
  mineError: string | null;
  requestsLoading: boolean;
  requestsError: string | null;
  requests: Record<string, TBooking[]>;
  usage: Record<string, TSegmentUsage>;
  connected: boolean;
  error: string | null;
}

const initialState: TBookingState = {
  searching: false,
  searchError: null,
  results: [],
  hasMore: false,
  mine: [],
  mineLoading: false,
  mineError: null,
  requestsLoading: false,
  requestsError: null,
  requests: {},
  usage: {},
  connected: false,
  error: null,
};

const upsert = (list: TBooking[], booking: TBooking): void => {
  const at = list.findIndex((b) => b.id === booking.id);
  if (at === -1) list.unshift(booking);
  else list[at] = booking;
};

const slice = createSlice({
  name: "booking",
  initialState,
  reducers: {
    // A booking.updated event arrived over SSE.
    // New bookings of mine are added by createBooking, so only existing ones
    // change here (accepted, waitlist offer, expired, cancelled by the driver).
    bookingEvent: (state, action: PayloadAction<TBooking>) => {
      const booking = action.payload;
      if (state.mine.some((b) => b.id === booking.id)) {
        upsert(state.mine, booking);
      }
      if (state.requests[booking.rideId]) {
        upsert(state.requests[booking.rideId], booking);
      }
    },
    // A ride.seats event arrived (driver only).
    seatsEvent: (
      state,
      action: PayloadAction<{
        rideId: string;
        totalSeats: number;
        reservedSeats: number;
        segmentUsage: number[];
        availableSeats: number;
        status: string;
      }>,
    ) => {
      const e = action.payload;
      state.usage[e.rideId] = {
        rideId: e.rideId,
        totalSeats: e.totalSeats,
        reservedSeats: e.reservedSeats,
        segmentCount: e.segmentUsage.length,
        availableSeats: e.availableSeats,
        status: e.status,
        segments: e.segmentUsage.map((seatsUsed, index) => ({
          index,
          seatsUsed,
          reserved: e.reservedSeats,
          free: e.totalSeats - seatsUsed,
        })),
      };
    },
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.connected = action.payload;
    },
    clearSearch: (state) => {
      state.results = [];
      state.hasMore = false;
      state.searchError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(searchRides.pending, (state) => {
        state.searching = true;
        state.searchError = null;
      })
      .addCase(searchRides.fulfilled, (state, action) => {
        state.searching = false;
        state.results = action.payload.append
          ? [...state.results, ...action.payload.items]
          : action.payload.items;
        state.hasMore = action.payload.hasMore;
      })
      .addCase(searchRides.rejected, (state, action) => {
        state.searching = false;
        state.searchError = action.payload?.message ?? "Search failed";
      })
      .addCase(createBooking.fulfilled, (state, action) => {
        upsert(state.mine, action.payload.booking);
      })
      .addCase(getMyBookings.pending, (state) => {
        state.mineLoading = true;
        state.mineError = null;
      })
      .addCase(getMyBookings.fulfilled, (state, action) => {
        state.mineLoading = false;
        state.mine = action.payload;
      })
      .addCase(getMyBookings.rejected, (state, action) => {
        state.mineLoading = false;
        state.mineError =
          action.payload?.message ?? "Could not load your bookings";
      })
      .addCase(cancelBooking.fulfilled, (state, action) => {
        upsert(state.mine, action.payload);
      })
      .addCase(getRideRequests.pending, (state) => {
        state.requestsLoading = true;
        state.requestsError = null;
      })
      .addCase(getRideRequests.fulfilled, (state, action) => {
        state.requestsLoading = false;
        state.requests[action.payload.rideId] = action.payload.bookings;
      })
      .addCase(getRideRequests.rejected, (state, action) => {
        state.requestsLoading = false;
        state.requestsError =
          action.payload?.message ?? "Could not load requests";
      })
      .addCase(getSegmentUsage.rejected, (state, action) => {
        state.requestsError =
          action.payload?.message ?? "Could not load seat usage";
      })
      .addCase(getSegmentUsage.fulfilled, (state, action) => {
        state.usage[action.payload.rideId] = action.payload;
      })
      .addCase(acceptBooking.fulfilled, (state, action) => {
        const rideRequests = state.requests[action.payload.rideId];
        if (rideRequests) upsert(rideRequests, action.payload);
      })
      .addCase(rejectBooking.fulfilled, (state, action) => {
        const rideRequests = state.requests[action.payload.rideId];
        if (rideRequests) upsert(rideRequests, action.payload);
      });
  },
});

export const { bookingEvent, seatsEvent, setConnected, clearSearch } =
  slice.actions;
export default slice.reducer;
