# Structured Programming — Final Exam Revision

A revision site for a structured programming (C++) final exam: 300 multiple-choice questions over 9 chapters and 60 topics. The interface is in Arabic, with the English term kept for every topic so the material matches the course.

**Use it:** https://mohamedeng969-bot.github.io/structured-programming-final/

## What it does

- **Random exam** — choose how many questions and they are drawn from every chapter
- **Full exam** — all 300 questions, in chapter order
- **Study one chapter or one topic** at a time
- The explanation for a question appears only after you answer it
- Topic pages link to a video for that topic
- Keyboard friendly, right-to-left layout, screen-reader announcements for question changes

## Tech

Static HTML, CSS and vanilla JavaScript. No framework and no build step.

The content is data, not code:

| File | What it holds |
| --- | --- |
| `questions.json` | The question bank: 300 questions with options, the correct answer and an explanation |
| `chapters.json` | The 9 chapters and the order of their topics |
| `app.js` | Exam generation, question rendering and the study views |
| `styles.css`, `fonts.css`, `fonts/` | Styling; the fonts are self-hosted, nothing loads from a CDN |

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/

Originally published at https://structured-programming-final.netlify.app/
