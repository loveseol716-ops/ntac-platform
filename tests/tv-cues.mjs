import assert from "node:assert/strict";
import {setGroups} from "../web/src/groups/tvCue.js";
assert.deepEqual(setGroups([{weight:50},{weight:50},{weight:55},{}]),[{kg:50,start:1,end:2},{kg:55,start:3,end:3},{kg:undefined,start:4,end:4}]);
