Scrape and seed real НМТ 2026 Ukrainian history questions from zno.osvita.ua into MongoDB.

Steps:
1. Check that the MongoDB container is running: `docker ps | grep ukraine-quiz-mongo`. If not running, start it: `docker compose up -d` from /Users/vladk/Documents/work/ukraine-history-quiz
2. Run the scraper/seed script: `npm run seed` from /Users/vladk/Documents/work/ukraine-history-quiz
3. Report how many questions were scraped per test variant and total inserted.

The script fetches 3 НМТ 2026 test sessions (IDs 713, 848, 849) from zno.osvita.ua, filters out image/map-based questions, and inserts only text-only multiple-choice questions. If the site is unreachable, report the error clearly.
