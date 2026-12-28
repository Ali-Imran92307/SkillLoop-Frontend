# Run the SkillLoop web image

The [backend deployment directory](https://github.com/Ali-Imran92307/SkillLoop-Backend/tree/main/deploy) contains the Compose stack and the Windows deployment script. It starts PostgreSQL, Neo4j, schema setup, the API, automatic trust updates and this web app together.

To build only the web app from this directory, use `docker build -t skillloop-frontend:local .`. The standalone Next.js server listens on port 3100. Supply `SKILLLOOP_API_URL` at runtime with the internal API address including `/api`. The Compose default is `http://api:3000/api`.

For maps, set `MAPBOX_PUBLIC_TOKEN` to the public browser token beginning with `pk.` when starting the container. Only this public token reaches the browser. Native development still supports `NEXT_PUBLIC_MAPBOX_TOKEN`. Do not put backend credentials in this repository or the image.

## Delivery

The GitHub Actions workflow runs on the development branch, main and pull requests to main. It runs unit tests, builds a Linux image, and deploys it on a temporary runner to check the home, trades and account pages. Successful main builds deliver a revision-tagged Docker archive and SHA-256 checksum as a workflow artifact for 14 days. Use **Run workflow** on main to recreate expired artifacts. The Windows deployment script loads the tested artifacts locally. The laptop does not run untrusted pull request jobs.
