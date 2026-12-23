export type TCoordinate = { lat: number; lng: number };

export type TBookingStatus =
  | "PENDING"
  | "WAITLISTED"
  | "ACCEPTED"
  | "REJECTED"
  | "CANCELLED"
  | "EXPIRED";

export type TBooking = {
  id: string;
  rideId: string;
  riderId: string;
  seats: number;
  pickupSegment: number;
  dropSegment: number;
  status: TBookingStatus;
  pricePaise: number | null;
  estimatePaise: number | null;
  expiresAt: string | null;
  waitlistedAt: string | null;
  waitlistPosition: number | null;
  createdAt: string;
  updatedAt: string;
};

export type TScore = {
  walkingMeters: number;
  walkingScore: number;
  timeDiffMinutes: number;
  timeScore: number;
  driverRating: number;
  ratingScore: number;
  total: number;
};

export type TSearchResult = {
  rideId: string;
  driver: { id: string; name: string; rating: number };
  departureTime: string;
  estimatedPickupTime: string;
  isEstimate: true;
  totalSeats: number;
  availableSeats: number;
  status: string;
  pickupSegment: number;
  dropSegment: number;
  segmentCount: number;
  estimatePaise: number;
  riderPath: [number, number][];
  route: [number, number][];
  score: TScore;
};

export type TSearchPage = {
  items: TSearchResult[];
  limit: number;
  offset: number;
  hasMore: boolean;
};

export type TSearchParams = {
  pickup: TCoordinate;
  drop: TCoordinate;
  windowStart: string;
  windowEnd: string;
  seats: number;
  maxDistanceKm: number;
  offset: number;
  limit: number;
};

export type TCreateBooking = {
  rideId: string;
  pickup: TCoordinate;
  drop: TCoordinate;
  seats: number;
  joinWaitlist: boolean;
  maxDistanceKm: number;
  // One key per user action, reused when the same action is retried.
  idempotencyKey: string;
};

export type TSegmentUsage = {
  rideId: string;
  totalSeats: number;
  reservedSeats: number;
  segmentCount: number;
  availableSeats: number;
  status: string;
  segments: {
    index: number;
    seatsUsed: number;
    reserved: number;
    free: number;
  }[];
};

export const ACTIVE_BOOKING_STATUSES: TBookingStatus[] = [
  "PENDING",
  "WAITLISTED",
  "ACCEPTED",
];

// Money is stored in paise. Display only.
export const formatRupees = (paise: number | null | undefined): string =>
  paise === null || paise === undefined ? "-" : `₹${(paise / 100).toFixed(2)}`;
