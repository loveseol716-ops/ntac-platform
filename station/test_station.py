import receiver as r
import asyncio,json
from unittest.mock import AsyncMock,patch

assert r.pulse(bytes([0,132]))==132 and r.pulse(bytes([1,138,0]))==138
assert not r.pulse(bytes([4,144])) and not r.pulse(bytes([1,2]))
pairs=json.loads(json.dumps({"one":"A","two":"B"}))
assert r.targets(pairs,{"two":"member"})=={"two":"B"}
assert not r.targets({"one":"A","two":"A"},{"one":"member"})
assert not r.targets(pairs,{})
class Fake:
    is_connected=True
    async def __aenter__(self): return self
    async def __aexit__(self,*args): self.is_connected=False
    async def start_notify(self,uuid,receive): receive(None,bytes([0,124]))
async def test():
    r.config={"pairs":pairs}
    r.tasks,r.samples,r.session={},{},None
    r.reconcile({"session":"a","members":{"one":"member"}})
    r.BleakClient=lambda *a,**kw:Fake()
    task=asyncio.create_task(r.monitor("one",object()))
    r.tasks["one"]=task
    await asyncio.sleep(.02)
    assert r.samples["one"][1]==124
    r.reconcile({"session":"b","members":{"one":"member"}})
    assert not r.tasks and not r.samples
    await asyncio.gather(task,return_exceptions=True)
    r.reconcile({})
    assert not r.roster
asyncio.run(test())
print("Station checks passed")
