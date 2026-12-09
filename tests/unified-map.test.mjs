import {test} from 'node:test';
import assert from 'node:assert/strict';
import {countryLayer,districtRegionLayer} from '../src/unified-map.mjs';
import {bindBudgetRegions} from '../src/regional-budgets.mjs';

test('country layers retain zero and exclude aggregates and missing values',()=>{
 const rows=[{name:'Россия',geoCode:'RUS',v:0},{name:'Мир',geoCode:null,v:10},{name:'США',geoCode:'USA',v:null}];
 assert.deepEqual(countryLayer(rows,{name:'v'},'countries'),[{name:'Россия',code:'RUS',value:0}]);
});
test('a national time series is mapped only when a single row is selected',()=>{
 const rows=[{name:'январь',v:2},{name:'февраль',v:3}];
 assert.deepEqual(countryLayer(rows,{name:'v'},'RUS'),[]);
 assert.deepEqual(countryLayer(rows.slice(0,1),{name:'v'},'RUS'),[{name:'январь',code:'RUS',value:2}]);
});
test('regional bindings match names and do not invent missing observations',()=>{
 const features=['Москва','Пермский край','Херсонская область'].map(name=>({properties:{name}}));
 const mapped=bindBudgetRegions(features,[{name:'г. Москва',value:0},{name:'Пермский край',value:7}]);
 assert.equal(mapped[0].row.value,0); assert.equal(mapped[1].row.value,7);assert.equal(mapped[2].row,null);
});

test('ambiguous periods are not silently assigned to a country',()=>{
 assert.deepEqual(countryLayer([{geoCode:'RUS',v:1},{geoCode:'RUS',v:2}],{name:'v'},'countries'),[]);
});

test('district data uses supplied aggregate values without summing regional values',()=>{
 const assigned=districtRegionLayer([{name:'Округ А',value:0}],[{name:'Регион 1',district:'Округ А'},{name:'Регион 2',district:'Округ Б'}]);
 assert.equal(assigned[0].value,0);assert.equal(assigned[1].value,undefined);
});
