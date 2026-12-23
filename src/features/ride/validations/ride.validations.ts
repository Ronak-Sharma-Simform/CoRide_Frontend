import { z } from "zod";

export const cooridinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
type TRideDataSchema = {
  id: string;
  providerId: string;
  vehicleId: string;
  sourceLabel: { lat: number; lng: number };
  destinationLabel: { lat: number; lng: number };
  route: { lat: number; lng: number }[];
  departureTime: Date;
  totalSeats: number;
  // Derived by the server from bookings: the minimum free seats over all segments.
  availableSeats: number;
  reservedSeats: number;
  segmentCount: number;
  totalCostPaise: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
};

export const CoordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const RideFormSchema = z.object({
  vehicleId: z.string().uuid("Vehicle Id is required"),

  sourceLabel: CoordinateSchema.optional(),

  destinationLabel: CoordinateSchema.optional(),

  route: z.array(CoordinateSchema),

  departureTime: z.date().refine((date) => date > new Date(), {
    message: "Departure must be in the future",
  }),

  totalSeats: z
    .number()
    .int("Seat number must be an integer")
    .min(1, "Seat Capacity must be at least 1")
    .max(10, "Seat capacity cannot exceed 10"),

  totalCostPaise: z
    .number()
    .int("Cost must be whole paise")
    .min(0, "Cost cannot be negative")
    .max(10_000_000, "Cost is too large"),
});

export type TRideForm = z.infer<typeof RideFormSchema>;
// The update body: no availableSeats (the server derives it) and a status that
// can only move a ride to COMPLETED or CANCELLED.
export const RideUpdateSchema = RideFormSchema.omit({ vehicleId: true })
  .partial()
  .extend({ status: z.enum(["COMPLETED", "CANCELLED"]).optional() });
export const RideUpdateData = z.object({
  id: z.string().uuid(),
  data: RideUpdateSchema,
});
export interface IRideResponseSchema {
  success: boolean;
  message: string;
  data: TRideDataSchema;
}
export interface IUserRideResponseSchema {
  success: boolean;
  message: string;
  data: TRideDataSchema[];
}
type TRideUpdateSchema = z.infer<typeof RideUpdateSchema>;
type TRideUpdateData = z.infer<typeof RideUpdateData>;
type TRide = z.infer<typeof RideFormSchema>;
export { TRide, TRideUpdateSchema, TRideUpdateData, TRideDataSchema };
export interface IRideDeleteReponseSchema {
  success: boolean;
  message: string;
}
