"""
Create or update the AgroSmart backend Space on Hugging Face.

Reads settings from crop_recommendation/.env (API keys) and
crop_recommendation/.env.production (database, storage, production values, HF_TOKEN),
then sets them as the Space's secrets and variables and uploads the Space files.
Nothing secret is printed.

    uv run --with huggingface_hub python deploy/huggingface/setup_space.py            # create / update settings and files
    uv run --with huggingface_hub python deploy/huggingface/setup_space.py --rebuild  # deploy the latest GitHub code
"""
import argparse
from pathlib import Path

from huggingface_hub import HfApi

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).parent

# Hidden on Hugging Face
SECRETS = [
    "SECRET_KEY", "DATABASE_URL",
    "GROQ_API_KEY", "GOOGLE_API_KEY", "OPENWEATHER_API_KEY", "ISDA_API_KEY",
    "SUPABASE_S3_ACCESS_KEY_ID", "SUPABASE_S3_SECRET_ACCESS_KEY",
    "DJANGO_SUPERUSER_PASSWORD", "GOOGLE_OAUTH_CLIENT_SECRET", "FACEBOOK_APP_SECRET",
]
# Visible on Hugging Face
VARIABLES = [
    "DEBUG", "FRONTEND_URLS", "FRONTEND_URL_REGEX", "ALLOWED_HOSTS",
    "SUPABASE_PROJECT_REF", "SUPABASE_STORAGE_BUCKET", "SUPABASE_S3_REGION",
    "DJANGO_SUPERUSER_USERNAME", "DJANGO_SUPERUSER_EMAIL", "WEB_WORKERS",
    "GOOGLE_OAUTH_CLIENT_ID", "FACEBOOK_APP_ID", "REQUIRE_NIDA_VERIFICATION",
    "CHAT_MODEL", "MODERATION_MODEL", "MODERATION_FALLBACK_MODEL", "IMAGE_MODERATION_MODEL",
]
# Production-only values must come from .env.production, never from the development .env
PRODUCTION_ONLY = {"DEBUG", "SECRET_KEY", "DATABASE_URL", "FRONTEND_URLS", "ALLOWED_HOSTS"}


def read_env(path):
    values = {}
    if path.exists():
        for line in path.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--space", default="agrosmart-api", help="Space name (default: agrosmart-api)")
    parser.add_argument("--rebuild", action="store_true", help="only rebuild the Space from the latest GitHub code")
    args = parser.parse_args()

    dev = read_env(ROOT / "crop_recommendation" / ".env")
    prod = read_env(ROOT / "crop_recommendation" / ".env.production")
    if not prod.get("HF_TOKEN"):
        raise SystemExit("Add HF_TOKEN to crop_recommendation/.env.production first.")

    api = HfApi(token=prod["HF_TOKEN"])
    user = api.whoami()["name"]
    repo_id = f"{user}/{args.space}"
    host = f"{user}-{args.space}".lower().replace("_", "-").replace(".", "-") + ".hf.space"

    if args.rebuild:
        api.restart_space(repo_id, factory_reboot=True)
        print(f"Rebuilding {repo_id} from the latest GitHub code: https://huggingface.co/spaces/{repo_id}")
        return

    api.create_repo(repo_id, repo_type="space", space_sdk="docker", private=False, exist_ok=True)
    print(f"Space: https://huggingface.co/spaces/{repo_id}")

    def value(name):
        if name in PRODUCTION_ONLY:
            return prod.get(name, "")
        return prod.get(name) or dev.get(name, "")

    settings = {name: value(name) for name in SECRETS + VARIABLES}
    settings["BACKEND_URL"] = f"https://{host}"
    missing = [n for n in ("SECRET_KEY", "DATABASE_URL", "DEBUG") if not settings.get(n)]
    if missing:
        raise SystemExit(f"Missing in .env.production: {', '.join(missing)}")

    for name in SECRETS:
        if settings[name]:
            api.add_space_secret(repo_id, name, settings[name])
    for name in VARIABLES + ["BACKEND_URL"]:
        if settings[name]:
            api.add_space_variable(repo_id, name, settings[name])
    print("secrets set:  ", ", ".join(n for n in SECRETS if settings[n]))
    print("variables set:", ", ".join(n for n in VARIABLES + ["BACKEND_URL"] if settings[n]))

    # Uploading the files starts the build
    for name in ("README.md", "Dockerfile"):
        api.upload_file(path_or_fileobj=str(HERE / name), path_in_repo=name, repo_id=repo_id,
                        repo_type="space", commit_message=f"Update {name}")
    print(f"Files uploaded; the build has started. API address: https://{host}")
    print(f"Watch the build: https://huggingface.co/spaces/{repo_id}?logs=build")


if __name__ == "__main__":
    main()
