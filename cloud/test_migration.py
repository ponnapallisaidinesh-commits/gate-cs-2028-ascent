import tempfile,sqlite3,json
from pathlib import Path
from unittest.mock import patch
from werkzeug.security import generate_password_hash
from migrate import migrate
class Fake:
    def __init__(self): self.rows=[];self.content=b''
    def request(self,m,url,**kw):
        if url.endswith('/verify'):self.result={'access_token':'sample'}
        elif url.endswith('/user'):self.result={'id':'destination','email_confirmed_at':'today','email':'a@example.org'}
        elif '/rest/' in url:
            if m=='POST':self.rows.append(kw['json'])
            self.result=self.rows
        elif '/object/' in url and m=='POST':self.content=kw['data']
        self.status_code=200
        return self
    def json(self):return self.result
with tempfile.TemporaryDirectory() as td:
    root=Path(td)
    data={'records':{'test':{'file':'file-test.txt'}},'status':{'unit':'saved'}}
    with sqlite3.connect(root/'study.db') as c:
        c.execute('create table student (id int,password text,version int,data text)')
        c.execute('insert into student values(1,?,2,?)',(generate_password_hash('original'),json.dumps(data)))
    f=root/'file-test.txt'
    f.write_bytes(b'private')
    fake=Fake()
    def run(password):
        with patch('getpass.getpass',side_effect=[password,'sample']),patch('builtins.input',return_value='a@example.org'):
            migrate(root,1,'https://test.supabase.co','sb_publishable_test',fake)
    for pw in ['wrong','original','original']:
        try:run(pw)
        except ValueError as e:assert 'password' in str(e) or 'replace' in str(e)
    assert len(fake.rows)==1 and fake.rows[0]['data']==data and fake.content==f.read_bytes()==b'private'
