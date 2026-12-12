-- Section 19 (docs/accounts.md): the PURSUE release alert is drafted and sent from the admin page too, so a draft
-- may be for either topic. One statement per ";" at a line end: the runner splits there.

alter table broadcast_draft drop constraint broadcast_draft_topic_check;

alter table broadcast_draft add constraint broadcast_draft_topic_check check (topic in ('digest','pursue'));
