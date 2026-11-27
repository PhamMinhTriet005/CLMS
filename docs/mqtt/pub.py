import os
import random
import time

from dotenv import load_dotenv
from paho.mqtt import client as mqtt_client

load_dotenv()

broker = os.getenv("MQTT_BROKER", "broker.example.com")
port = int(os.getenv("MQTT_PORT", "8883"))
topic = os.getenv("MQTT_TOPIC", "clms/test/mqtt")
client_id = f"publish-{random.randint(0, 1000)}"
username = os.getenv("MQTT_USERNAME", "your-username")
password = os.getenv("MQTT_PASSWORD", "your-password")
ca_cert = os.getenv("MQTT_CA_CERT", "./ca.crt")


def connect_mqtt():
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


def publish(client):
    msg_count = 1
    while True:
        time.sleep(1)
        msg = f"messages: {msg_count}"
        result = client.publish(topic, msg)
        status = result[0]
        if status == 0:
            print(f"Sent `{msg}` to topic `{topic}`")
        else:
            print(f"Failed to send message to topic {topic}")
        msg_count += 1
        if msg_count > 5:
            break


def run():
    client = connect_mqtt()
    client.loop_start()
    publish(client)
    client.loop_stop()
    client.disconnect()


if __name__ == "__main__":
    run()
