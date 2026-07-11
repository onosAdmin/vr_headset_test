FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl hostname \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY server ./server
COPY entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh

ENV PORT=5000
EXPOSE 5000

ENTRYPOINT ["./entrypoint.sh"]
