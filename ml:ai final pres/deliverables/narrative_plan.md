# Airbnb Pricing Analysis Final Deck Plan

## Audience
- Professor Reza Mousavi and classmates evaluating technical rigor, business value, and presentation quality.

## Objective
- Show that a data-driven pricing framework can help Airbnb hosts and property managers in New York City make better nightly pricing decisions.

## Narrative Arc
1. Establish why mispricing matters in a crowded short-term rental market.
2. Clarify the business questions and what success looks like.
3. Deepen the data profile, especially modality, scale, missingness, and cleaning.
4. Show the strongest descriptive patterns before moving into modeling.
5. Compare models, highlight the best-performing approach, and explain what features matter most.
6. Translate the findings into pricing recommendations, limitations, and next steps.

## Slide List
1. Cover: title, team, course, and one-sentence result.
2. Executive Summary: three takeaways and the roadmap.
3. Business Problem: why hosts need pricing analytics.
4. Goals and Success Criteria: project questions and business value.
5. Data Profile: modality, scope, target variable, missing values, and cleaning.
6. Exploratory Findings: borough and room-type pricing differences.
7. Methods: end-to-end modeling pipeline and model comparison setup.
8. Results: model comparison and best-model performance.
9. Price Drivers: feature importance and interpretation.
10. Managerial Implications: actionable pricing recommendations.
11. Limitations and Next Steps: constraints, future data, and closing takeaway.

## Source Plan
- Kaggle NYC Airbnb Open Data page for continuity with Phase 1.
- Inside Airbnb for original listing data context.
- Supporting Airbnb pricing studies showing the importance of location, room type, and reviews.
- Local analysis outputs from `analysis/summary.json` and `analysis/figures/`.

## Visual System
- Clean editorial layout with navy, slate, and warm orange accents.
- Serif-forward titles with sans-serif body text for an academic/business look.
- Full-width hero image on the cover and chart-driven visuals on analysis slides.
- Reusable cards for metrics, recommendations, and takeaways.

## Asset Needs
- `analysis/figures/price_map.png`
- `analysis/figures/missing_values.png`
- `analysis/figures/borough_median_price.png`
- `analysis/figures/room_type_median_price.png`
- `analysis/figures/model_mae.png`
- `analysis/figures/feature_importance.png`

## Editability Plan
- Keep all titles, subtitles, bullets, captions, and callouts as editable slide text.
- Use images only for the generated charts and spatial plot.
- Put sources in speaker notes so the visible slides stay concise.
