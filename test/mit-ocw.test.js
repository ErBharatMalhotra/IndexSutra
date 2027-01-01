import test from 'node:test';
import assert from 'node:assert/strict';
import {mitCourse} from '../src/mit-ocw.js';
test('MIT courses require published OCW links and classify topics',()=>{
 const item={id:42,platform:{code:'ocw'},published:true,title:'Astronomy',url:'https://ocw.mit.edu/courses/example/',ocw_topics:['Astronomy'],course_feature:['Lecture Notes']};
 assert.equal(mitCourse(item).domain,'astronomy');
 assert.equal(mitCourse({...item,url:'https://example.org/courses/'}),null);
 assert.equal(mitCourse({...item,published:false}),null);
});
