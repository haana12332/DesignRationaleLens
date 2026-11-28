-- DesignRationaleLens: メジャー機能の削除
-- 019 を実行済みの場合はこのファイルを追加で実行してください。
-- Supabase の SQL Editor、または psql で実行してください。何度実行しても同じ状態になります。
--
--   measurements（010 で作成。要素間の距離の注釈）を削除する。保存済みのメジャーはすべて消える。
--   010_create_measurements.sql はメジャー機能とともに削除した。

BEGIN;

DROP TABLE IF EXISTS measurements;

COMMIT;
