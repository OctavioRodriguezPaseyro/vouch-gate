# Recruiting the first pilot team

## Where to start

Start with open-source maintainers and small teams that already publish their agent workflows. Large-company procurement and security review can consume more time than the experiment itself.

## Fit

Good fit:

- already opens agent-authored PRs,
- has CI and a human review step,
- has at least ten changes after the claims are established (30 in Presencia),
- can name one human owner for the claims and freeze them before the pilot PRs,
- is willing to report negative results.

Poor fit:

- no human review,
- a single huge PR per month,
- no stable test/CI signal,
- wants a guarantee or a certification,
- wants a vendor demo rather than an experiment.

## The ask

The numbers below describe the generic pilot. The active Presencia Soberana
backend pilot amended them to a frozen 20-claim portfolio and 30 changes; see
[`presencia-soberana.md`](presencia-soberana.md).

One repository, one team, three claims defined and calibrated before the pilot PRs, five control PRs, ten prospective PRs, one interview, and permission to publish an anonymized result.

## Outreach message

For a public post, use [`public-call.md`](public-call.md). For direct outreach,
keep it short and neutral. Do not sell the tool; propose an experiment.

> We are testing whether a claim/evidence gate helps teams that already use coding agents on real PRs. It is not a sales call and there is no cost.
>
> The generic pilot is one repository, a small claim portfolio defined and
> calibrated before the PRs, ten prospective PRs, and a short reviewer
> interview. The active Presencia pilot uses a reviewed 20-claim/30-change
> amendment. We will publish the result even if it does not help.
>
> If you already have CI and human review, and you are willing to record review time and the cases where the gate is wrong, I can send the one-page protocol.

Spanish:

> Estamos probando si una compuerta de claims y evidencia ayuda a equipos que ya usan agentes de programación en PRs reales. No es una venta y no tiene costo.
>
> El piloto genérico es un repositorio, un portfolio chico de claims definido y calibrado antes de los PRs, diez PRs prospectivos y una entrevista breve con quien revisa. El piloto activo de Presencia usa una enmienda revisada de 20 claims y 30 cambios. Publicamos el resultado aunque no sirva.
>
> Si ya tienen CI y revisión humana, y están dispuestos a registrar tiempo de revisión y los casos donde la compuerta se equivoca, les paso el protocolo de una página.

## What not to say

- “This proves your PRs are safe.”
- “It replaces review.”
- “It works for every codebase.”
- “Just add these twenty claims.”

The pitch is the experiment, not the product.
