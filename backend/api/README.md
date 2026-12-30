![restAPI](restAPI.png)

## Create a Meeting

To initiate a meeting, send an HTTP request to MiroTalk’s server with your API key. Set your own `API_KEY_SECRET` in `.env`, every request is refused while it is empty or still the old published default:

```bash
API_KEY_SECRET=your_api_key_secret # generate it with: openssl rand -hex 32
```

Then use the same value in the examples below.

Use the following examples to make API calls:

```bash
# Node.js
node meeting.js
node join.js

# PHP
php meeting.php
php join.php

# Python
python3 meeting.py
python3 join.py

# Bash
./meeting.sh
./join.sh
```

The server response will contain a meeting URL that can be embedded in your client using an iframe.

---

## Embed a Meeting

To embed a meeting in your service or app, use an iframe with the source attribute set to the meeting URL obtained from the HTTP response.

```html
<iframe
    allow="camera; microphone; display-capture; fullscreen; clipboard-read; clipboard-write; web-share; autoplay; picture-in-picture"
    src="https://c2c.mirotalk.com/?room=test"
    style="height: 100vh; width: 100vw; border: 0px;"
></iframe>
```

---

## Fast Integration

Integrate video meetings into your website or application quickly by incorporating the following iframe code:

```html
<iframe
    allow="camera; microphone; display-capture; fullscreen; clipboard-read; clipboard-write; web-share; autoplay; picture-in-picture"
    src="https://c2c.mirotalk.com/"
    style="height: 100vh; width: 100vw; border: 0px;"
></iframe>
```
