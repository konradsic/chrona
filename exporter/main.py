import os.path

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

import json
import re
from typing import Dict, Any


def merge_wakatime_data(main: dict, join: dict, main_days: int, join_days: int = 7) -> dict:
    merged = {
        "total": main.get("total", 0) + join.get("total", 0),
        "daily_average": 0,  # will calculate below
        "categories": {},
        "projects": {},
        "languages": {},
        "editors": {},
        "operating_systems": {},
        "machines": {}
    }

    # weighted daily average
    merged_days = main_days + join_days
    merged["daily_average"] = int(
        round((main["daily_average"] * main_days + join["daily_average"] * join_days) / merged_days)
    )

    # merge nested dicts by summing values
    for key in ["categories", "projects", "languages", "editors", "operating_systems", "machines"]:
        merged[key] = dict(main.get(key, {}))  # copy main dict
        for subk, val in join.get(key, {}).items():
            merged[key][subk] = merged[key].get(subk, 0) + val

    # also return how many days are represented
    merged["days"] = merged_days
    return merged

def parse_time_to_seconds(text: str) -> int:
    """Convert 'X hrs Y mins Z secs' into seconds"""
    hrs = mins = secs = 0
    if m := re.search(r'(\d+)\s*hr', text):
        hrs = int(m.group(1))
    if m := re.search(r'(\d+)\s*min', text):
        mins = int(m.group(1))
    if m := re.search(r'(\d+)\s*sec', text):
        secs = int(m.group(1))
    return hrs * 3600 + mins * 60 + secs

def parse_wakatime_email(body: str) -> Dict[str, Any]:
    data = {
        "total": 0,
        "daily_average": 0,
        "categories": {},
        "projects": {},
        "languages": {},
        "editors": {},
        "operating_systems": {},
        "machines": {}
    }

    lines = [line.strip() for line in body.splitlines()]

    data["total"] = parse_time_to_seconds(lines[3])
    data["daily_average"] = parse_time_to_seconds(lines[6])

    section = None
    for line in lines:
        if section == "machines" and line == "":
            break
        if line == "":
            continue

        # detect section headers
        elif line.lower().startswith("categories:"):
            section = "categories"
        elif line.lower().startswith("projects:"):
            section = "projects"
        elif line.lower().startswith("languages:"):
            section = "languages"
        elif line.lower().startswith("editors:"):
            section = "editors"
        elif line.lower().startswith("operating systems:"):
            section = "operating_systems"
        elif line.lower().startswith("machines:"):
            section = "machines"

        # entries inside sections
        elif section:
            if ":" in line:
                key, val = line.split(":", 1)
                data[section][key.strip()] = parse_time_to_seconds(val.strip())

    return data


# If modifying these scopes, delete the file token.json.
SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"]

from base64 import urlsafe_b64decode

def get_message_body(msg_payload):
    """Extracts body text from Gmail message payload"""
    if 'parts' in msg_payload:
        for part in msg_payload['parts']:
            if part['mimeType'] == 'text/plain':
                return urlsafe_b64decode(part['body']['data']).decode('utf-8')
            elif part['mimeType'] == 'text/html':
                return urlsafe_b64decode(part['body']['data']).decode('utf-8')
    else:
        # single-part message
        return urlsafe_b64decode(msg_payload['body']['data']).decode('utf-8')


def main():
  """Shows basic usage of the Gmail API.
  Lists the user's Gmail labels.
  """
  creds = None
  # The file token.json stores the user's access and refresh tokens, and is
  # created automatically when the authorization flow completes for the first
  # time.
  if os.path.exists("token.json"):
    creds = Credentials.from_authorized_user_file("token.json", SCOPES)
  # If there are no (valid) credentials available, let the user log in.
  if not creds or not creds.valid:
    if creds and creds.expired and creds.refresh_token:
      creds.refresh(Request())
    else:
      flow = InstalledAppFlow.from_client_secrets_file(
          "credentials.json", SCOPES
      )
      creds = flow.run_local_server(port=0)
    # Save the credentials for the next run
    with open("token.json", "w") as token:
      token.write(creds.to_json())

  try:
    # Call the Gmail API
    service = build("gmail", "v1", credentials=creds)
    query = "from:noreply@wakatime.com weekly"
    results = service.users().messages().list(userId="me", q=query).execute()
    messages = results.get("messages", [])

    if not messages:
      print("No labels found.")
      return
    print("Messages:")
    final_boss_dict = {}
    for i, msg in enumerate(messages):
      try:
        msg_id = msg['id']
        full_msg = service.users().messages().get(
          userId='me', id=msg_id, format='full'
        ).execute()

        payload = full_msg["payload"]
        body = get_message_body(payload)
        res = parse_wakatime_email(body)
        print(res)
        print("Joining in...")
        line = body.split("\n")[0]
        date = re.search(r"\b\d{4}-\d{2}-\d{2}\b", line).group(0)
        final_boss_dict[date] = res
      except Exception as e: print("error", str(e))

    with open("wakatime_data.json", "w") as f: json.dump(final_boss_dict, f)

  except HttpError as error:
    # TODO(developer) - Handle errors from gmail API.
    print(f"An error occurred: {error}")


if __name__ == "__main__":
  main()
