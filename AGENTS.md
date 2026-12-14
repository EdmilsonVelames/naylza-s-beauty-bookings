<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Team access (is_staff, professional_id_of, is_client_of_professional, useMyProfessional via my_professional()) only counts active professionals; why: a deactivated professional must lose staff access everywhere.
- professionals: anon/authenticated get column-level SELECT on public columns only; commission_percent and user_id are read via professionals_admin()/my_professional(); why: those columns are private to the admin.
- Phone login resolves private profile identities only server-side and uses standard password auth with durable attempt limits; why: callers must never discover account emails or bypass password checks.
- Normalize Brazilian phone login identities consistently in TypeScript and PostgreSQL, rejecting duplicate new/changed profile numbers; why: punctuation must not select different accounts and old duplicates must not silently sign into the wrong account.
- Professional booking photos prefer the linked active professional's own profiles.avatar_url (signed server-side via professionalAvatarUrls, only for active professionals) and fall back to professionals.image_url; why: the owner wants staff photos integrated while client avatars stay private.
