import { configureStore } from "@reduxjs/toolkit";
import authReducer, {
  accessTokenRefreshed,
  sessionExpired,
} from "@/features/auth/store/auth.slice";
import { registerAuthBridge } from "@/services/api";
import vehicleReducer from "@/features/vehicle/store/vehicle.slice";
import rideReducer from "@/features/ride/store/ride.slice";
import bookingReducer from "@/features/booking/store/booking.slice";
export const store = configureStore({
  reducer: {
    auth: authReducer,
    vehicle: vehicleReducer,
    ride: rideReducer,
    booking: bookingReducer,
  },
});
registerAuthBridge({
  getAccessToken: () => store.getState().auth.accessToken,
  setAccessToken: (token) => store.dispatch(accessTokenRefreshed(token)),
  onSessionExpired: () => store.dispatch(sessionExpired()),
});
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export default store;
