import os
import random

from dotenv import load_dotenv
from paho.mqtt import client as mqtt_client

load_dotenv()

broker = os.getenv("MQTT_BROKER", "broker.example.com")
port = int(os.getenv("MQTT_PORT", "8883"))
topic = os.getenv("MQTT_TOPIC", "clms/test/mqtt")
client_id = f"subscribe-{random.randint(0, 100)}"
username = os.getenv("MQTT_USERNAME", "your-username")
password = os.getenv("MQTT_PASSWORD", "your-password")
ca_cert = os.getenv("MQTT_CA_CERT", "./ca.crt")


def connect_mqtt() -> mqtt_client.Client:
    def on_connect(client, userdata, flags, reason_code, properties):
        if reason_code == 0:
            print("Connected to MQTT Broker!")
        else:
            print(f"Failed to connect, return code {reason_code}")

    client = mqtt_client.Client(
        client_id=client_id,
        callback_api_version=mqtt_client.CallbackAPIVersion.VERSION2,
    )
    if ca_cert and os.path.exists(ca_cert):
        client.tls_set(ca_certs=ca_cert)
    else:
        client.tls_set()
    client.username_pw_set(username, password)
    client.on_connect = on_connect
    client.connect(broker, port)
    return client


def subscribe(client: mqtt_client.Client):
    def on_message(client, userdata, msg):
        print(f"Received `{msg.payload.decode()}` from `{msg.topic}` topic")

    client.subscribe(topic)
    client.on_message = on_message


def run():
    client = connect_mqtt()
    subscribe(client)
    client.loop_forever()


if __name__ == "__main__":
    run()
