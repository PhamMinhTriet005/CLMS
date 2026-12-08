import argparse
import json
from datetime import UTC, datetime
from urllib.request import Request, urlopen
from uuid import uuid4


def arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Send a CLMS device telemetry or SOS packet")
    parser.add_argument("--child-id", required=True)
    parser.add_argument("--device-id", required=True)
    parser.add_argument("--token", required=True)
    parser.add_argument("--latitude", required=True, type=float)
    parser.add_argument("--longitude", required=True, type=float)
    parser.add_argument("--accuracy", type=float, default=5.0)
    parser.add_argument("--battery", type=int, default=80)
    parser.add_argument("--sos", action="store_true")
    parser.add_argument("--transport", choices=["http", "mqtt"], default="http")
    parser.add_argument("--api-url", default="http://localhost:8000/api/v1")
    parser.add_argument("--mqtt-host", default="localhost")
    parser.add_argument("--mqtt-port", type=int, default=1883)
    return parser.parse_args()


def payload(args: argparse.Namespace) -> dict:
    location = {
        "latitude": args.latitude,
        "longitude": args.longitude,
        "accuracyMeters": args.accuracy,
        "source": "GPS",
    }
    body = {
        "messageId": str(uuid4()),
        "childId": args.child_id,
        "deviceId": args.device_id,
        "deviceToken": args.token,
        "timestamp": datetime.now(UTC).isoformat(),
        "location": location,
    }
    if not args.sos:
        body["deviceStatus"] = {
            "batteryLevel": args.battery,
            "networkStatus": "ONLINE",
            "activity": "MOVING",
        }
    return body


def send_http(args: argparse.Namespace, body: dict) -> None:
    endpoint = "sos" if args.sos else "telemetry"
    request = Request(
        f"{args.api_url.rstrip('/')}/realtime/{endpoint}",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "X-Device-Token": args.token},
        method="POST",
    )
    with urlopen(request, timeout=10) as response:  # noqa: S310 - local user-selected URL
        print(response.read().decode())


def send_mqtt(args: argparse.Namespace, body: dict) -> None:
    from paho.mqtt.publish import single

    event = "sos" if args.sos else "telemetry"
    topic = f"clms/devices/{args.device_id}/{event}"
    single(topic, json.dumps(body), hostname=args.mqtt_host, port=args.mqtt_port, qos=1)
    print(f"Published {body['messageId']} to {topic}")


def main() -> None:
    args = arguments()
    body = payload(args)
    if args.transport == "mqtt":
        send_mqtt(args, body)
    else:
        send_http(args, body)


if __name__ == "__main__":
    main()
