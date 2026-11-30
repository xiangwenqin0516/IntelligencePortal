import pymysql
from _config import DB_CONFIG

conn = pymysql.connect(**DB_CONFIG)
try:
    with conn.cursor(pymysql.cursors.DictCursor) as cur:
        # 开启事务
        conn.begin()

        # 1. 把 user_id=2 的 4 条过户给 user_id=3
        cur.execute('UPDATE vault_items SET user_id = 3 WHERE user_id = 2')
        print('过户条数:', cur.rowcount)

        # 2. 删除旧的 3 条 (id=2, 3, 7)
        cur.execute('DELETE FROM vault_items WHERE id IN (2, 3, 7)')
        print('删除条数:', cur.rowcount)

        # 提交
        conn.commit()

        # 3. 验证最终结果
        cur.execute('''SELECT vi.id, vi.user_id, vi.username, vi.url, vi.notes,
                              va.name as app_name
                       FROM vault_items vi
                       LEFT JOIN vault_apps va ON va.id = vi.app_id
                       ORDER BY vi.id''')
        print()
        print('=== 最终 vault_items ===')
        for r in cur.fetchall():
            print(' ', dict(r))
except Exception as e:
    conn.rollback()
    print('FAILED, rolled back:', e)
    raise
finally:
    conn.close()
