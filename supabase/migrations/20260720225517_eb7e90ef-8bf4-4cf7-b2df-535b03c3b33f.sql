
-- Add new categories for specific activities and pausa
INSERT INTO public.activity_categories (code, label, sort_order) VALUES
  ('pausa', 'Pausa transicional', 6),
  ('desestressar', 'Desestressar', 7),
  ('relaxar', 'Relaxar', 8),
  ('ansiedade', 'Alívio de ansiedade', 9),
  ('foco', 'Foco e produtividade', 10)
ON CONFLICT (code) DO NOTHING;

-- Seed placeholder activities
INSERT INTO public.activities (title, body, category_codes, plan_codes, is_active) VALUES
  ('Exemplo de atividade de pausa', 'Respire fundo por 30 segundos. Sinta o ar entrar e sair. Você merece essa pausa.', ARRAY['pausa'], ARRAY['free','plus'], true),
  ('Exemplo de atividade', 'Feche os olhos, conte até 10 lentamente e volte quando estiver pronto.', ARRAY['dormir'], ARRAY['plus'], true),
  ('Exemplo de atividade', 'Feche os olhos, conte até 10 lentamente e volte quando estiver pronto.', ARRAY['desestressar'], ARRAY['plus'], true),
  ('Exemplo de atividade', 'Feche os olhos, conte até 10 lentamente e volte quando estiver pronto.', ARRAY['relaxar'], ARRAY['plus'], true),
  ('Exemplo de atividade', 'Feche os olhos, conte até 10 lentamente e volte quando estiver pronto.', ARRAY['ansiedade'], ARRAY['plus'], true),
  ('Exemplo de atividade', 'Feche os olhos, conte até 10 lentamente e volte quando estiver pronto.', ARRAY['foco'], ARRAY['plus'], true);
