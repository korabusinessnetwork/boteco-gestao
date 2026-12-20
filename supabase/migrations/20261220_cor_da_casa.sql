-- Cor de destaque de cada casa (docs/02): a tela da casa, o menu do gerente e a casa no painel do dono.
-- Vem do banco, nunca do código, porque cada cliente escolhe as suas.
alter table public.casas add column cor text check (cor ~* '^#[0-9a-f]{6}$');
