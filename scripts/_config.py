"""从环境变量或后端 .env 读取连接配置。

脚本里不要硬编码数据库密码和保管箱主密钥 —— 仓库里不放任何真实密钥。
优先级：进程环境变量 > 后端 .env > 内置默认值。

后端 .env 路径：<repo>/IntelligencePortal/scripts/_config.py -> <repo>/Intelligence/.env
"""
import os

_HERE = os.path.dirname(os.path.abspath(__file__))
_BACKEND_ENV = os.path.normpath(os.path.join(_HERE, '..', '..', 'Intelligence', '.env'))


def _read_env_file(path):
    data = {}
    if not os.path.exists(path):
        return data
    with open(path, encoding='utf-8', errors='ignore') as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith('#') or '=' not in line:
                continue
            key, value = line.split('=', 1)
            data[key.strip()] = value.strip().strip('"').strip("'")
    return data


_FILE = _read_env_file(_BACKEND_ENV)


def env(key, default=None):
    value = os.environ.get(key) or _FILE.get(key)
    if value in (None, ''):
        return default
    return value


DB_CONFIG = dict(
    host=env('DB_HOST', '127.0.0.1'),
    port=int(env('DB_PORT', '3306')),
    user=env('DB_USER', 'dev'),
    password=env('DB_PASSWORD', ''),
    database=env('DB_NAME', 'dev_db'),
)

# 保管箱 AES-256 主密钥（Base64，32 字节）。用于解密 vault_items.password_encrypted。
VAULT_MASTER_KEY = env('VAULT_MASTER_KEY', '')
