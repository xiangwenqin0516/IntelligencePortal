import pymysql
from _config import DB_CONFIG

conn = pymysql.connect(**DB_CONFIG)
with conn.cursor(pymysql.cursors.DictCursor) as cur:
    # 所有用户
    print('=== 所有用户 ===')
    cur.execute('SELECT id, username, email, role, status, created_at FROM users')
    for r in cur.fetchall():
        print('  ', dict(r))
    print()

    # 所有 vault_items 按 user_id 分组
    print('=== vault_items 按 user_id 分组 ===')
    cur.execute('''SELECT user_id, COUNT(*) as cnt, MIN(created_at), MAX(updated_at)
                   FROM vault_items GROUP BY user_id''')
    for r in cur.fetchall():
        print('  ', dict(r))
    print()

    # 详细列出每条
    cur.execute('''SELECT vi.id, vi.user_id, vi.username, vi.url, vi.notes,
                          vi.created_at, vi.updated_at,
                          va.name as app_name
                   FROM vault_items vi
                   LEFT JOIN vault_apps va ON va.id = vi.app_id
                   ORDER BY vi.user_id, vi.id''')
    print('=== 每条 vault 详情 ===')
    for r in cur.fetchall():
        print(' ', dict(r))
    print()

    # 看看 notes 字段实际值
    print('=== notes 原始字节（看有没有 mojibake）===')
    cur.execute('SELECT id, user_id, username, notes, HEX(notes) FROM vault_items')
    for r in cur.fetchall():
        print('  id={} user_id={} username={!r} notes={!r} hex={}'.format(
            r[0], r[1], r[2], r[3], r[4]))
