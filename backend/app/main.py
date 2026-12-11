from fastapi import FastAPI

app = FastAPI(
    title="Coconut Pay",
    description=(
        "Cross-border payment orchestration "
        "and financial network digital twin"
    ),
    version="0.1.0",
)


@app.get("/")
def home():
    return {
        "name": "Coconut Pay",
        "message": "The coconut is alive!",
        "version": "0.1.0",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "mode": "simulation",
        "real_payments_enabled": False,
    }


@app.get("/api/corridors")
def supported_corridors():
    return {
        "corridors": [
            {
                "source": "India",
                "destination": "Singapore",
                "source_currency": "INR",
                "destination_currency": "SGD",
                "acceptance_methods": ["QR", "NFC"],
            },
            {
                "source": "Singapore",
                "destination": "India",
                "source_currency": "SGD",
                "destination_currency": "INR",
                "acceptance_methods": ["QR", "NFC"],
            },
        ]
    }
