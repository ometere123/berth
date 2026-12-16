# Render native Python deployment does not use this file. Included for local dev only.
FROM python:3.12-slim
WORKDIR /app
COPY apps/runner/requirements.lock /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt
COPY . /app
CMD ["uvicorn","berth_runner.main:app","--app-dir","apps/runner","--host","0.0.0.0","--port","8000"]
