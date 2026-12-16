# Render native Python deployment does not use this file. Included for local dev only.
FROM python:3.12-slim
WORKDIR /app
COPY . /app
RUN bash apps/runner/install_runtime.sh
CMD ["uvicorn","berth_runner.main:app","--app-dir","apps/runner","--host","0.0.0.0","--port","8000"]
