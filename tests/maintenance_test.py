"""Package verification uses only synthetic in-memory archives."""
import hashlib
from io import BytesIO
import unittest
import zipfile
from maintenance import verify


class PackageTest(unittest.TestCase):
    def test_reject_unreviewed_content(self):
        name = 'system-rad/system-rad.php'
        expected = {name: hashlib.sha256(b'approved').hexdigest()}
        for files in [{}, {name: b'altered'}, {name: b'approved', 'system-rad/docs/private.txt': b'extra'},
                      {name: b'approved', 'system-rad/assets/pending.jpg': b'pending'}]:
            with self.subTest(names=list(files)), BytesIO() as data:
                with zipfile.ZipFile(data, 'w') as package:
                    for path, content in files.items():
                        package.writestr(path, content)
                with self.assertRaises(SystemExit):
                    verify(data, expected)


if __name__ == '__main__':
    unittest.main()
