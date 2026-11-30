import pymysql, base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from _config import DB_CONFIG, VAULT_MASTER_KEY

KEY_B64 = VAULT_MASTER_KEY
key = base64.b64decode(KEY_B64)
print('key length (bytes):', len(key), '(need 32)')
print()

conn = pymysql.connect(**DB_CONFIG)
with conn.cursor(pymysql.cursors.DictCursor) as cur:
    cur.execute('''SELECT vi.id, vi.user_id, vi.username, vi.url, vi.notes,
                          vi.password_encrypted, va.name as app_name
                   FROM vault_items vi
                   LEFT JOIN vault_apps va ON va.id = vi.app_id
                   ORDER BY vi.id''')
    rows = cur.fetchall()
    print('=== 所有 vault_items ===')
    for r in rows:
        line = '  id={} user_id={} app={!r} username={!r} url={!r}'.format(
            r['id'], r['user_id'], r['app_name'], r['username'], r['url'])
        print(line)
        try:
            ct = base64.b64decode(r['password_encrypted'])
            # AES-GCM: 12-byte IV + ciphertext + 16-byte tag (Java 通常把 tag 拼到末尾)
            iv = ct[:12]
            plaintext = AESGCM(key).decrypt(iv, ct[12:], None)
            print('    decrypted password:', repr(plaintext))
        except Exception as e:
            print('    decrypt FAILED:', e)
