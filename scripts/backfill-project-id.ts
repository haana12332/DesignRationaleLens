/**
 * 既存の rationale_comments に project_id を埋め込むバックフィルスクリプト。
 * migration 015 適用後、一度だけ実行する。
 *
 * 実行方法:
 *   docker exec app-backend npx ts-node /app/scripts/backfill-project-id.ts
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function backfill() {
  console.log('バックフィル開始...');

  // layer_node_id 経由のパス
  const { error: e1, count: c1 } = await supabase.rpc('exec_sql', {
    sql: `
      UPDATE rationale_comments rc
      SET project_id = ga.project_id
      FROM layer_nodes ln
      JOIN gui_artifacts ga ON ln.gui_artifact_id = ga.id
      WHERE rc.layer_node_id = ln.id
        AND rc.project_id IS NULL;
    `,
  });
  if (e1) console.error('layer_node_id パス:', e1.message);
  else console.log(`layer_node_id パス: ${c1 ?? '?'} 件更新`);

  // attribute_id 経由のパス
  const { error: e2 } = await supabase.rpc('exec_sql', {
    sql: `
      UPDATE rationale_comments rc
      SET project_id = ga.project_id
      FROM attribute a
      JOIN layer_nodes ln ON a.layer_node_id = ln.id
      JOIN gui_artifacts ga ON ln.gui_artifact_id = ga.id
      WHERE rc.attribute_id = a.id
        AND rc.project_id IS NULL;
    `,
  });
  if (e2) console.error('attribute_id パス:', e2.message);

  // screen_transition_id 経由のパス
  const { error: e3 } = await supabase.rpc('exec_sql', {
    sql: `
      UPDATE rationale_comments rc
      SET project_id = ga.project_id
      FROM screen_transitions st
      JOIN layer_nodes ln ON st.source_layer_node_id = ln.id
      JOIN gui_artifacts ga ON ln.gui_artifact_id = ga.id
      WHERE rc.screen_transition_id = st.id
        AND rc.project_id IS NULL;
    `,
  });
  if (e3) console.error('screen_transition_id パス:', e3.message);

  // overlay_id 経由のパス
  const { error: e4 } = await supabase.rpc('exec_sql', {
    sql: `
      UPDATE rationale_comments rc
      SET project_id = ga.project_id
      FROM overlays o
      JOIN gui_artifacts ga ON o.gui_artifact_id = ga.id
      WHERE rc.overlay_id = o.id
        AND rc.project_id IS NULL;
    `,
  });
  if (e4) console.error('overlay_id パス:', e4.message);

  // 残件確認
  const { count } = await supabase
    .from('rationale_comments')
    .select('*', { count: 'exact', head: true })
    .is('project_id', null);
  console.log(`バックフィル完了。project_id=NULL の残件: ${count ?? '?'} 件`);
}

backfill().catch(console.error);
