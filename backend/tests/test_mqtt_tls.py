import ssl

import pytest

from app.modules.realtime.workers import create_mqtt_tls_context


def test_mqtt_tls_loads_bundled_ca() -> None:
    context = create_mqtt_tls_context(True, "certs/emqxsl-ca.crt")
    assert isinstance(context, ssl.SSLContext)
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert context.check_hostname is True


def test_mqtt_tls_rejects_missing_ca() -> None:
    with pytest.raises(FileNotFoundError):
        create_mqtt_tls_context(True, "certs/missing-ca.crt")


def test_mqtt_ca_cannot_be_used_without_tls() -> None:
    with pytest.raises(ValueError):
        create_mqtt_tls_context(False, "certs/emqxsl-ca.crt")
