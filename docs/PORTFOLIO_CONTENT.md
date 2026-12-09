# Portfolio content

The Sacred Archives, direct portfolio, and professional summary share one typed `PortfolioContent` snapshot. The Supabase provider reads the current public snapshot and uses the existing local content from `src/content/portfolio.ts` when it cannot read a publication. `src/content/essences.ts` supplies the stable IDs, order, colors, and names. The migration copies the local content into an editable draft for the owner to review before publishing.

| Record | Content |
| --- | --- |
| Profile | Name, title, tagline, availability, approved public contact links, and an optional downloadable résumé |
| Sections | Seven stable essence IDs with archive titles, editorial copy, timeline entries, skill groups, or project cards |
| Projects | Overview, problem and solution, documented features, stack, and optional architecture, contributions, impact, media, and external links |
| Credentials | Public designation, issuer or category, optional dates, and approved evidence links or media |

Provide an approved public image or PDF path and a descriptive label for each media record. The UI omits optional fields when they are absent. Store private evidence and raw activity records away from the public build.

## Project sources

- CodeFora’s README documents browser editing, Yjs synchronization, workspace files, Judge0 execution, and WebRTC audio. The current package manifests establish the React, Monaco, Firebase, Socket.IO, Express, and Yjs stack. AI assistance is documented, with the inference provider left unspecified because the dependency manifest and README differ. [CodeFora README](https://github.com/ganeshvanamala/Codefora#readme) · [Frontend manifest](https://raw.githubusercontent.com/ganeshvanamala/Codefora/main/frontend/package.json) · [Backend manifest](https://raw.githubusercontent.com/ganeshvanamala/Codefora/main/backend/package.json)
- KampusKart’s README documents the workbook catalogue, custom PDF ordering, cart, checkout, status tracking, and React, Express, MongoDB Atlas, and Cloudinary architecture. Its team metrics come from the owner’s brief. [KampusKart README](https://github.com/ganeshvanamala/KampusKart#readme)
- SU AI is owner-supplied research in progress. Public details cover the design, stated stack, and intended workflows.

## Verification before deployment

- [ ] Confirm education dates, honours designation, and the reported 9.2/10 CGPA against owner-approved records.
- [ ] Confirm AWS validity, NPTEL course, Microsoft Learn credential, Linguaskill level, and CodeChef rating. Add only official verification links and approved visual evidence.
- [ ] Verify KampusKart’s team-reported sales, order count, revenue, and measurement periods. Confirm any individual contributions before adding them.
- [ ] Check the CodeFora and KampusKart feature descriptions against the deployments. Review any public screenshots for sensitive information before including them.
- [ ] Confirm the leadership term, vision statement, contact destinations, and availability copy for public release.
- [ ] Add the approved résumé PDF, confirm its public information, and test download under the final hosting base path.
