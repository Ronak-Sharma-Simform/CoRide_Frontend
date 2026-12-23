import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type {
  TCoordinate,
  TSearchResult,
} from "@/features/booking/validations/booking.validations";

type Props = {
  pickup: TCoordinate | null;
  drop: TCoordinate | null;
  onPick: (point: TCoordinate) => void;
  selected: TSearchResult | null;
};

const Clicks = ({ onPick }: { onPick: Props["onPick"] }) => {
  useMapEvents({
    click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }),
  });
  return null;
};

// Click once for the pickup point, again for the drop point. The selected
// ride's full route is grey; the part the rider would travel is highlighted.
const SearchMap = ({ pickup, drop, onPick, selected }: Props) => (
  <MapContainer
    center={[23.0225, 72.5714]}
    zoom={12}
    style={{ height: "100%", width: "100%" }}
  >
    <TileLayer
      attribution="&copy; OpenStreetMap contributors"
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    />
    <Clicks onPick={onPick} />
    {pickup && (
      <Marker position={[pickup.lat, pickup.lng]}>
        <Popup>Pickup</Popup>
      </Marker>
    )}
    {drop && (
      <Marker position={[drop.lat, drop.lng]}>
        <Popup>Drop</Popup>
      </Marker>
    )}
    {selected && (
      <>
        <Polyline
          positions={selected.route}
          pathOptions={{ color: "#9ca3af" }}
        />
        <Polyline
          positions={selected.riderPath}
          pathOptions={{ color: "#2563eb", weight: 6 }}
        />
      </>
    )}
  </MapContainer>
);

export default SearchMap;
