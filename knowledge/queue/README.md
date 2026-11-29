# The review queue

Suggestions waiting for a person: one file each, named `YYYY-MM-DD-<world>-<topic>.md`, from
[TEMPLATE.md](TEMPLATE.md). Anyone (a player, the owner, an agent's report) may add one; nothing here is shown on
the map.

A person reviewing a suggestion either:

- **accepts it:** finds an `auto` or `review` source (../sources/registry.json) that says the same, writes the fact into the world's record in
  `../planet-knowledge/` (`pending`, with its source id) and deletes the suggestion in the same pull request; or
- **declines it:** deletes the file, with the reason in the pull request.

A suggestion's own source never counts as the fact's source unless its trust level is `auto` or `review` (../README.md).
