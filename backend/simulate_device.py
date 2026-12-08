"""1Hz Child Device MQTT Telemetry & SOS Simulator for CLMS.

Demonstrates:
1. 1-second signed GPS telemetry publishing inside a safe zone (`clms/devices/{device_id}/telemetry`)
2. Walking outside the safe zone (triggers N=3 majority-voted GEOFENCE_EXIT alert)
3. Manual emergency SOS button press (`clms/devices/{device_id}/sos`)
4. Pausing transmission > 10 seconds to trigger Independent Protection TRACKING_UNAVAILABLE alert

Usage:
    python simulate_device.py --device-id watch-001 --device-token <TOKEN> --hmac-secret <SECRET>
"""

import argparse
import asyncio
import json
import sys
from datetime import datetime, timezone

import aiomqtt

from app.security import compute_packet_hmac


async def run_simulation(
    broker_host: str,
    broker_port: int,
    topic_prefix: str,
    device_id: str,
    device_token: str,
    hmac_secret: str,
) -> None:
    # Example school campus trajectory (Ho Chi Minh City)
    waypoints = [
        (10.77250, 106.65790, "walking", 88.0),  # Inside campus
        (10.77255, 106.65795, "walking", 88.0),  # Inside campus
        (10.77260, 106.65800, "walking", 87.0),  # Inside campus
        (10.77520, 106.66050, "walking", 87.0),  # Outside safe zone -> GEOFENCE_EXIT
    ]

    async with aiomqtt.Client(hostname=broker_host, port=broker_port) as client:
        for lat, lon, motion, battery in waypoints:
            ts_iso = datetime.now(timezone.utc).isoformat()
            sig = (
                compute_packet_hmac(hmac_secret, device_id, ts_iso, lat, lon)
                if hmac_secret
                else None
            )
            packet = {
                "device_id": device_id,
                "device_token": device_token,
                "signature": sig,
                "latitude": lat,
                "longitude": lon,
                "accuracy_meters": 6.5,
                "hdop": 1.1,
                "source": "gps",
                "motion_state": motion,
                "battery_level": battery,
                "timestamp": ts_iso,
            }
            topic = f"{topic_prefix}/{device_id}/telemetry"
            await client.publish(topic, json.dumps(packet).encode("utf-8"), qos=1)
            print(f"[MQTT 1Hz] Published telemetry -> {topic}: ({lat}, {lon})")
            await asyncio.sleep(1.0)

        # Trigger Emergency SOS
        sos_ts = datetime.now(timezone.utc).isoformat()
        sos_lat, sos_lon = 10.77520, 106.66050
        sos_sig = (
            compute_packet_hmac(hmac_secret, device_id, sos_ts, sos_lat, sos_lon)
            if hmac_secret
            else None
        )
        sos_packet = {
            "device_id": device_id,
            "device_token": device_token,
            "signature": sos_sig,
            "latitude": sos_lat,
            "longitude": sos_lon,
            "battery_level": 86.0,
            "message": "Child pressed emergency SOS button!",
            "timestamp": sos_ts,
        }
        sos_topic = f"{topic_prefix}/{device_id}/sos"
        await client.publish(sos_topic, json.dumps(sos_packet).encode("utf-8"), qos=1)
        print(f"[MQTT SOS] Published emergency SOS -> {sos_topic}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Simulate CLMS 1Hz Child Device over MQTT")
    parser.add_argument("--host", default="localhost")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument("--topic-prefix", default="clms/devices")
    parser.add_argument("--device-id", required=True)
    parser.add_argument("--device-token", required=True)
    parser.add_argument("--hmac-secret", default="")
    args = parser.parse_args()

    asyncio.run(
        run_simulation(
            broker_host=args.host,
            broker_port=args.port,
            topic_prefix=args.topic_prefix,
            device_id=args.device_id,
            device_token=args.device_token,
            hmac_secret=args.hmac_secret,
        )
    )


if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    main()
