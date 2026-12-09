# Confirmed mobile telemetry

The user confirmed this baseline on 27 November 2026 from the CLMS Monitor Location Service screenshot. The notification shows readings, not a wire schema. Demo coordinates remain fictional; no precise location from the screenshot is copied into source or fixtures.

| Reading | Normalized web field | Unit and treatment |
| --- | --- | --- |
| Lat and Lng | location.position.latitude and longitude | Geographic coordinates for the marker and two-dimensional geofence |
| Accuracy | location.accuracyMeters | Meters; missing remains null |
| Speed | location.speedMetersPerSecond | Meters per second; zero is valid |
| Altitude | location.altitude | Numeric value; unit null until confirmed, or m after backend verification/conversion |
| Device ID | child.device.id and deviceTelemetry.deviceId | Registered device identity mapped to one child; not authentication |
| Battery | deviceTelemetry.batteryPercent | Percentage 0 through 100 inclusive; zero is valid |

X/Y/Z were an earlier guess and are excluded. No motion, accelerometer, fall detection, or Arduino Cloud bridge is assumed from this screenshot.

The transport remains phone app to MQTT broker to backend, followed by HTTPS/WebSocket to the web. Confirm actual topic names, keys, authentication, message identity and ordering, source measurement timestamps, invalid-value sentinels, altitude unit/reference, and periodic background behavior. The displayed string android_id must be checked as a placeholder instead of shared across production devices.

Battery-only updates cannot refresh GPS, move a marker, or confirm inside status. After more than ten seconds without valid GPS, keep the last point and timestamp as historical. Speed and altitude retain that location sample time; battery has its own receipt time. Unknown values are not converted to zero.

This updates phase-three contracts and mock UI. Phase four remains safe-zone editing, validation, saving, and MFA.
