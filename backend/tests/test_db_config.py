import os
import unittest
from unittest.mock import patch

import certifi

from app.database.connection import build_database_config


class TestDatabaseConfig(unittest.TestCase):
    def test_01_tidb_cloud_url_enables_tls_and_strips_ssl_query_params(self):
        env = {
            "MYSQL_DATABASE_URL": (
                "mysql://2abc.root:myPass@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/"
                "rent_a_room_db?ssl_verify_cert=true&ssl_verify_identity=true"
            ),
            "DB_SSL_MODE": "auto",
        }
        with patch.dict(os.environ, env, clear=True):
            url, connect_args = build_database_config()

        self.assertEqual(url.drivername, "mysql+pymysql")
        self.assertEqual(url.host, "gateway01.ap-southeast-1.prod.aws.tidbcloud.com")
        self.assertEqual(url.port, 4000)
        self.assertEqual(url.database, "rent_a_room_db")
        self.assertEqual(dict(url.query), {})
        self.assertEqual(connect_args["ssl_ca"], certifi.where())
        self.assertTrue(connect_args["ssl_verify_cert"])
        self.assertTrue(connect_args["ssl_verify_identity"])

    def test_02_discrete_tidb_env_vars_handle_special_password_chars(self):
        env = {
            "DB_HOST": "gateway01.us-west-2.prod.aws.tidbcloud.com",
            "DB_PORT": "4000",
            "DB_USER": "user123",
            "DB_PASSWORD": "p@ss#word/123",
            "DB_NAME": "rent_a_room_db",
            "DB_SSL_MODE": "auto",
        }
        with patch.dict(os.environ, env, clear=True):
            url, connect_args = build_database_config()

        self.assertEqual(url.username, "user123")
        self.assertEqual(url.password, "p@ss#word/123")
        self.assertEqual(url.port, 4000)
        self.assertTrue(connect_args["ssl_verify_cert"])
        self.assertTrue(connect_args["ssl_verify_identity"])

    def test_03_local_mysql_keeps_ssl_off_by_default(self):
        env = {
            "MYSQL_DATABASE_URL": "mysql+pymysql://root:root@localhost:3306/rent_a_room_db",
            "DB_SSL_MODE": "auto",
        }
        with patch.dict(os.environ, env, clear=True):
            url, connect_args = build_database_config()

        self.assertEqual(url.host, "localhost")
        self.assertEqual(url.port, 3306)
        self.assertEqual(connect_args, {})


if __name__ == "__main__":
    unittest.main()
