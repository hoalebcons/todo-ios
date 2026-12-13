import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  SafeAreaView, StatusBar, KeyboardAvoidingView, Platform, Modal,
  Alert, Pressable,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@my_tasks_v1';
const COLORS = {
  bg: '#F4F8FC', white: '#FFFFFF', navy: '#142D4E', blue: '#2878D0',
  cyan: '#43B9DC', pale: '#E8F3FC', text: '#1B2B40', muted: '#8292A5',
  line: '#E5EDF5', green: '#20A477', red: '#E16B76', amber: '#E5A33B',
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const pad = n => String(n).padStart(2, '0');
const dateKey = d => d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
const fromKey = key => { const [y,m,d] = key.split('-').map(Number); return new Date(y,m-1,d,12); };
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const sameDay = (a,b) => dateKey(a) === dateKey(b);
const dayLabel = key => fromKey(key).toLocaleDateString('en-US',{weekday:'long',day:'numeric',month:'long'});
const dateLabel = key => fromKey(key).toLocaleDateString('en-US',{day:'2-digit',month:'2-digit',year:'numeric'});
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const weekdayIndex = d => (d.getDay()+6)%7;

function DatePickerModal({ visible, value, onClose, onSelect, title }) {
  const [month, setMonth] = useState(() => fromKey(value || dateKey(new Date())));
  useEffect(() => { if (visible) setMonth(fromKey(value || dateKey(new Date()))); }, [visible, value]);
  const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
  const offset = weekdayIndex(first);
  const days = new Date(month.getFullYear(), month.getMonth()+1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({length:days},(_,i)=>i+1)];
  while (cells.length % 7) cells.push(null);
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.modalShade}><View style={styles.dateModal}>
      <View style={styles.modalHead}><Text style={styles.modalTitle}>{title || 'Choose date'}</Text><TouchableOpacity onPress={onClose}><Text style={styles.closeText}>Close</Text></TouchableOpacity></View>
      <View style={styles.monthNav}>
        <TouchableOpacity style={styles.navButton} onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1,12))}><Text style={styles.navText}>‹</Text></TouchableOpacity>
        <Text style={styles.monthTitle}>{MONTHS[month.getMonth()]} {month.getFullYear()}</Text>
        <TouchableOpacity style={styles.navButton} onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1,12))}><Text style={styles.navText}>›</Text></TouchableOpacity>
      </View>
      <View style={styles.calendarGrid}>{WEEKDAYS.map(w=><Text key={w} style={styles.weekday}>{w}</Text>)}
        {cells.map((n,i)=>{ if(!n) return <View key={'e'+i} style={styles.calendarCell}/>; const key=dateKey(new Date(month.getFullYear(),month.getMonth(),n,12)); const selected=key===value; const today=key===dateKey(new Date()); return <TouchableOpacity key={key} style={[styles.calendarCell,selected&&styles.pickerSelected]} onPress={()=>onSelect(key)}><Text style={[styles.calendarDay,selected&&styles.pickerSelectedText,today&&!selected&&styles.todayText]}>{n}</Text></TouchableOpacity>; })}
      </View>
      <TouchableOpacity style={styles.todayButton} onPress={()=>onSelect(dateKey(new Date()))}><Text style={styles.todayButtonText}>Today</Text></TouchableOpacity>
    </View></View>
  </Modal>;
}


function SectionTitle({ title, right }) {
  return <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{title}</Text>{right || null}</View>;
}
function TaskRow({ item, completed, onToggle, onDelete, tag }) {
  return <View style={styles.taskRow}>
    <TouchableOpacity style={[styles.check,completed&&styles.checkDone]} onPress={onToggle}><Text style={styles.checkMark}>{completed?'✓':''}</Text></TouchableOpacity>
    <View style={styles.taskWords}><Text style={[styles.taskName,completed&&styles.taskNameDone]}>{item.title}</Text>{tag ? <Text style={styles.taskTag}>{tag}</Text> : null}</View>
    {onDelete ? <TouchableOpacity onPress={onDelete} style={styles.remove}><Text style={styles.removeText}>×</Text></TouchableOpacity> : null}
  </View>;
}

export default function App() {
  const [tasks,setTasks] = useState([]);
  const [habits,setHabits] = useState([]);
  const [completions,setCompletions] = useState({});
  const [cycle,setCycle] = useState(null);
  const [loading,setLoading] = useState(true);
  const [entryDate,setEntryDate] = useState(dateKey(new Date()));
  const [input,setInput] = useState('');
  const [datePicker,setDatePicker] = useState(null);
  const [habitModal,setHabitModal] = useState(false);
  const [habitName,setHabitName] = useState('');
  const [habitDays,setHabitDays] = useState([0,1,2,3,4,5,6]);
  const [cycleModal,setCycleModal] = useState(false);
  const [cycleDateField,setCycleDateField] = useState(null);
  const [cyclePickerMonth,setCyclePickerMonth] = useState(new Date(new Date().getFullYear(),new Date().getMonth(),1,12));
  const [cycleStart,setCycleStart] = useState(dateKey(addDays(new Date(),1)));
  const [cycleEnd,setCycleEnd] = useState(dateKey(addDays(new Date(),30)));
  const [monthCursor,setMonthCursor] = useState(new Date(new Date().getFullYear(),new Date().getMonth(),1,12));
  const [detailDate,setDetailDate] = useState(null);
  const [upcomingRange,setUpcomingRange] = useState('7D');

  useEffect(()=>{ (async()=>{
    try {
      const raw=await AsyncStorage.getItem(STORAGE_KEY);
      if(raw){
        const data=JSON.parse(raw);
        if(Array.isArray(data)){
          const migrated=data.map(t=>({...t,id:String(t.id||uid()),date:t.date||dateKey(new Date(t.createdAt||Date.now()))}));
          const done={};
          migrated.forEach(t=>{if(t.completed) done[dateKey(fromKey(t.date))+':'+t.id]=true;});
          setTasks(migrated); setCompletions(done);
        } else {
          setTasks(Array.isArray(data.tasks)?data.tasks:[]);
          setHabits(Array.isArray(data.habits)?data.habits:[]);
          setCompletions(data.completions||{});
          setCycle(data.cycle||null);
        }
      }
    } catch(e){ Alert.alert('Data error','Could not load saved data.'); }
    finally {setLoading(false);}
  })();},[]);
  useEffect(()=>{if(!loading) AsyncStorage.setItem(STORAGE_KEY,JSON.stringify({version:2,tasks,habits,completions,cycle})).catch(e=>console.log('Save error',e));},[tasks,habits,completions,cycle,loading]);

  const todayKey=dateKey(new Date());
  const todayInPeriod=!!cycle&&todayKey>=cycle.start&&todayKey<=cycle.end;
  const scheduledHabits=useMemo(()=>todayInPeriod?habits.filter(h=>h.days.includes(weekdayIndex(fromKey(todayKey)))):[],[habits,todayInPeriod,todayKey]);
  const dayTasks=useMemo(()=>tasks.filter(t=>t.date===todayKey),[tasks,todayKey]);
  const upcomingTasks=useMemo(()=>{
    const end=upcomingRange==='7D'?dateKey(addDays(fromKey(todayKey),6)):upcomingRange==='30D'?dateKey(addDays(fromKey(todayKey),29)):null;
    return tasks.filter(t=>t.date>=todayKey&&(!end||t.date<=end))
      .sort((a,b)=>a.date.localeCompare(b.date)||(a.title||'').localeCompare(b.title||''));
  },[tasks,upcomingRange,todayKey]);
  const dailyItems = useMemo(()=>[
    ...dayTasks.map(t=>({id:t.id,title:t.title,kind:'task',source:t})),
    ...scheduledHabits.map(h=>({id:h.id,title:h.title,kind:'habit',source:h})),
  ],[dayTasks,scheduledHabits]);
  const isDone = (item,key=todayKey) => !!completions[key+':'+item.id];
  const doneCount = dailyItems.filter(i=>isDone(i)).length;
  const totalCount = dailyItems.length;
  const dailyRate = totalCount ? doneCount/totalCount : 0;
  const cycleDays = cycle ? Math.max(1,Math.round((fromKey(cycle.end)-fromKey(cycle.start))/86400000)+1) : 0;
  const elapsedCount = cycle ? Math.max(0,Math.min(cycleDays,Math.floor((fromKey(todayKey)-fromKey(cycle.start))/86400000)+1)) : 0;
  const elapsedKeys = cycle ? Array.from({length:elapsedCount},(_,i)=>dateKey(addDays(fromKey(cycle.start),i))) : [];
  const dayStats = key => {
    const one=tasks.filter(t=>t.date===key);
    const inPeriod=!!cycle&&key>=cycle.start&&key<=cycle.end;
    const recurring=inPeriod?habits.filter(h=>h.days.includes(weekdayIndex(fromKey(key)))):[];
    const items=[...one,...recurring];
    const done=items.filter(i=>completions[key+':'+i.id]).length;
    return {done,total:items.length,full:items.length>0&&done===items.length,inPeriod};
  };
  const fullDays=elapsedKeys.filter(k=>dayStats(k).full).length;
  const discipline=elapsedCount>0?fullDays/elapsedCount:0;
  const streakAnchor=cycle&&todayKey>=cycle.start&&todayKey<=cycle.end?(dayStats(todayKey).full?fromKey(todayKey):addDays(fromKey(todayKey),-1)):null;
  let streak=0;
  if(streakAnchor&&dateKey(streakAnchor)>=cycle.start){for(let d=new Date(streakAnchor);dateKey(d)>=cycle.start;d=addDays(d,-1)){if(dayStats(dateKey(d)).full)streak++;else break;}}
  const toggleItem=(item,key=todayKey)=>setCompletions(prev=>({...prev,[key+':'+item.id]:!prev[key+':'+item.id]}));

  const addTask=()=>{
    const title=input.trim(); if(!title)return;
    setTasks(prev=>[{id:uid(),title,date:entryDate},...prev]); setInput('');
  };
  const removeTask=id=>Alert.alert('Delete task?','This task will be removed.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>setTasks(p=>p.filter(t=>t.id!==id))}]);
  const saveHabit=()=>{
    const title=habitName.trim(); if(!title)return;
    setHabits(p=>[...p,{id:uid(),title,days:[...habitDays]}]); setHabitName('');setHabitDays([0,1,2,3,4,5,6]);setHabitModal(false);
  };
  const removeHabit=id=>Alert.alert('Delete habit?','This habit will no longer appear.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>setHabits(p=>p.filter(h=>h.id!==id))}]);
  const resetApp=()=>Alert.alert('Reset My Day?','This will permanently delete all tasks, habits, completion history and period settings on this device.',[
    {text:'Cancel',style:'cancel'},
    {text:'Reset everything',style:'destructive',onPress:async()=>{
      setLoading(true);
      try { await AsyncStorage.removeItem(STORAGE_KEY); } catch(e) { Alert.alert('Reset failed','Could not clear saved data.'); setLoading(false); return; }
      setTasks([]);setHabits([]);setCompletions({});setCycle(null);
      setEntryDate(dateKey(new Date()));setInput('');setHabitName('');setHabitDays([0,1,2,3,4,5,6]);
      setUpcomingRange('7D');setDetailDate(null);setDatePicker(null);setHabitModal(false);setCycleModal(false);
      setCycleStart(dateKey(addDays(new Date(),1)));setCycleEnd(dateKey(addDays(new Date(),30)));
      setLoading(false);
    }}
  ]);
  const openCycle=()=>{setCycleStart(cycle?.start||dateKey(addDays(new Date(),1)));setCycleEnd(cycle?.end||dateKey(addDays(new Date(),30)));setCycleDateField(null);setCycleModal(true);};
  const saveCycle=()=>{if(cycleEnd<cycleStart){Alert.alert('Invalid dates','End date must be on or after start date.');return;}setCycle({start:cycleStart,end:cycleEnd});setCycleModal(false);};
  const monthDays=new Date(monthCursor.getFullYear(),monthCursor.getMonth()+1,0).getDate();
  const monthOffset=weekdayIndex(new Date(monthCursor.getFullYear(),monthCursor.getMonth(),1,12));
  const monthCells=[...Array(monthOffset).fill(null),...Array.from({length:monthDays},(_,i)=>i+1)];
  while(monthCells.length%7)monthCells.push(null);
  const openDetails=key=>{setDetailDate(key);};

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg}/>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS==='ios'?'padding':undefined} keyboardVerticalOffset={8}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.topHeader}><View><Text style={styles.eyebrow}>MY DAY</Text><Text style={styles.heading}>Today</Text><Text style={styles.subheading}>{dayLabel(todayKey)}</Text></View><View style={styles.logoMark}><Text style={styles.logoText}>D</Text></View></View>

        <View style={styles.card}>
          <View style={styles.cardTop}><View><Text style={styles.kicker}>DAILY PROGRESS</Text><Text style={styles.cardHeading}>{dailyRate===1&&totalCount>0?'All done':dailyRate>=.5?'Keep going':'One day or day One'}</Text></View><Text style={styles.bigPercent}>{Math.round(dailyRate*100)}%</Text></View>
          <View style={styles.progressTrack}><View style={[styles.progressFill,{width:(dailyRate*100)+'%'}]}/></View>
          <Text style={styles.helper}>{doneCount} / {totalCount} done</Text>
          <View style={styles.taskList}>{dailyItems.length===0?<Text style={styles.emptyText}>No tasks yet.</Text>:dailyItems.map(item=><TaskRow key={item.kind+item.id} item={item} completed={isDone(item)} onToggle={()=>toggleItem(item)} tag={item.kind==='habit'?'HABIT':''} onDelete={item.kind==='task'?()=>removeTask(item.id):null}/>)}</View>
        </View>

        <SectionTitle title="Upcoming task" right={<Text style={styles.helper}>{upcomingTasks.length} tasks</Text>}/>
        <View style={styles.card}>
          <View style={styles.rangeSwitch}>
            {[{label:'All',value:'ALL'},{label:'Next 7D',value:'7D'},{label:'Next 30D',value:'30D'}].map(option=><TouchableOpacity key={option.value} style={[styles.rangeChip,upcomingRange===option.value&&styles.rangeChipActive]} onPress={()=>setUpcomingRange(option.value)}><Text style={[styles.rangeChipText,upcomingRange===option.value&&styles.rangeChipTextActive]}>{option.label}</Text></TouchableOpacity>)}
          </View>
          {upcomingTasks.length===0?<Text style={styles.emptyText}>No upcoming tasks in this period.</Text>:upcomingTasks.map((task,index)=>{
            const previousDate=index>0?upcomingTasks[index-1].date:null;
            const showDate=task.date!==previousDate;
            return <View key={task.id}>
              {showDate?<Text style={styles.upcomingDate}>{task.date===todayKey?'TODAY':dayLabel(task.date).toUpperCase()}</Text>:null}
              <TaskRow item={task} completed={!!completions[task.date+':'+task.id]} onToggle={()=>toggleItem(task,task.date)} onDelete={()=>removeTask(task.id)}/>
            </View>;
          })}
        </View>

        <SectionTitle title="Target" />
        <View style={styles.card}>
          <View style={styles.subSectionHeader}>
            <View><Text style={styles.kicker}>PERIOD</Text>{cycle?<Text style={styles.cardHeading}>{dateLabel(cycle.start)} – {dateLabel(cycle.end)}</Text>:<Text style={styles.emptyTargetTitle}>No period set</Text>}</View>
            <TouchableOpacity onPress={openCycle}><Text style={styles.link}>{cycle?'Edit':'＋ Set up'}</Text></TouchableOpacity>
          </View>
          {cycle?<View style={styles.periodStats}>
            <View style={styles.statBox}><Text style={styles.statValue}>{cycleDays}</Text><Text style={styles.statLabel}>Days</Text></View>
            <View style={styles.statDivider}/>
            <View style={styles.statBox}><Text style={styles.statValue}>{Math.round(discipline*100)}%</Text><Text style={styles.statLabel}>Perfect days</Text></View>
            <View style={styles.statDivider}/>
            <View style={styles.statBox}><Text style={styles.statValue}>{streak}</Text><Text style={styles.statLabel}>Streak</Text></View>
          </View>:null}
          <View style={styles.targetDivider}/>
          <View style={styles.subSectionHeader}><Text style={styles.kicker}>HABIT</Text><TouchableOpacity onPress={()=>setHabitModal(true)}><Text style={styles.link}>＋ Add</Text></TouchableOpacity></View>
          {habits.length===0?<Text style={styles.emptyText}>No habits yet.</Text>:habits.map(h=><View key={h.id} style={styles.habitRow}><View style={styles.habitDot}/><View style={styles.flex}><Text style={styles.taskName}>{h.title}</Text><Text style={styles.taskTag}>{h.days.length===7?'DAILY':h.days.length===5?'WEEKDAY':h.days.length===2&&h.days.includes(5)&&h.days.includes(6)?'WEEKEND':h.days.map(d=>WEEKDAYS[d]).join(' · ')}</Text></View><TouchableOpacity onPress={()=>removeHabit(h.id)}><Text style={styles.removeText}>×</Text></TouchableOpacity></View>)}
        </View>

        <SectionTitle title="Monthly" right={<Text style={styles.helper}></Text>}/>
        <View style={styles.card}>
          <View style={styles.monthNav}><TouchableOpacity style={styles.navButton} onPress={()=>setMonthCursor(new Date(monthCursor.getFullYear(),monthCursor.getMonth()-1,1,12))}><Text style={styles.navText}>‹</Text></TouchableOpacity><Text style={styles.monthTitle}>{MONTHS[monthCursor.getMonth()]} {monthCursor.getFullYear()}</Text><TouchableOpacity style={styles.navButton} onPress={()=>setMonthCursor(new Date(monthCursor.getFullYear(),monthCursor.getMonth()+1,1,12))}><Text style={styles.navText}>›</Text></TouchableOpacity></View>
          <View style={styles.calendarGrid}>{WEEKDAYS.map(w=><Text key={w} style={styles.weekday}>{w}</Text>)}
            {monthCells.map((n,i)=>{if(!n)return <View key={'blank'+i} style={styles.monthCell}/>;const key=dateKey(new Date(monthCursor.getFullYear(),monthCursor.getMonth(),n,12));const s=dayStats(key);const today=key===todayKey;const future=key>todayKey;const status=s.inPeriod?(future?'future':s.full?'complete':'incomplete'):null;const hasOutsideTask=!s.inPeriod&&tasks.some(t=>t.date===key);return <TouchableOpacity key={key} style={[styles.monthCell,today&&styles.todayCell]} onPress={()=>openDetails(key)}><Text style={[styles.monthDay,today&&styles.todayText]}>{n}</Text>{s.inPeriod?<View style={[styles.statusValue,status==='complete'?styles.statusComplete:status==='incomplete'?styles.statusIncomplete:styles.statusFuture]}><Text style={styles.statusValueText}>{s.done}/{s.total}</Text></View>:hasOutsideTask?<View style={styles.outsideTaskDot}/>:null}</TouchableOpacity>;})}
          </View>
          <View style={styles.legend}>
            <View style={styles.legendItem}><View style={[styles.legendDot,{backgroundColor:COLORS.green}]}/><Text style={styles.legendText}>Complete</Text></View>
            <View style={styles.legendItem}><View style={[styles.legendDot,{backgroundColor:COLORS.red}]}/><Text style={styles.legendText}>Incomplete</Text></View>
            <View style={styles.legendItem}><View style={[styles.legendDot,{backgroundColor:'#AEB8C4'}]}/><Text style={styles.legendText}>Upcoming</Text></View>
          </View>
        </View>
        <View style={styles.resetArea}>
          <TouchableOpacity style={styles.resetButton} onPress={resetApp}><Text style={styles.resetButtonText}>Reset app</Text></TouchableOpacity>
          <Text style={styles.resetHint}>Clear all tasks, habits and target settings</Text>
        </View>
        <View style={styles.bottomSpace}/>
      </ScrollView>

      <View style={styles.addBar}>
        <TouchableOpacity style={styles.addDate} onPress={()=>setDatePicker('entry')}><Text style={styles.addDateDay}>{fromKey(entryDate).getDate()}</Text><Text style={styles.addDateMonth}>{pad(fromKey(entryDate).getMonth()+1)}/{fromKey(entryDate).getFullYear()}</Text></TouchableOpacity>
        <TextInput style={styles.addInput} placeholder="Add a task..." placeholderTextColor={COLORS.muted} value={input} onChangeText={setInput} onSubmitEditing={addTask} returnKeyType="done" maxLength={120}/>
        <TouchableOpacity style={[styles.addButton,!input.trim()&&styles.addDisabled]} onPress={addTask} disabled={!input.trim()}><Text style={styles.addButtonText}>＋</Text></TouchableOpacity>
      </View>
    </KeyboardAvoidingView>

    <DatePickerModal visible={datePicker==='entry'} value={entryDate} title="Task date" onClose={()=>setDatePicker(null)} onSelect={k=>{setEntryDate(k);setDatePicker(null);}}/>

    <Modal visible={habitModal} transparent animationType="slide" onRequestClose={()=>setHabitModal(false)}>
      <View style={styles.modalShade}><View style={styles.formModal}>
        <View style={styles.modalHead}><Text style={styles.modalTitle}>New habit</Text><TouchableOpacity onPress={()=>setHabitModal(false)}><Text style={styles.closeText}>Close</Text></TouchableOpacity></View>
        <Text style={styles.fieldLabel}>NAME</Text><TextInput style={styles.formInput} placeholder="e.g. Read for 20 minutes" value={habitName} onChangeText={setHabitName} maxLength={80}/>
        <Text style={styles.fieldLabel}>REPEAT</Text>
        <View style={styles.quickDays}>{[{label:'All day',days:[0,1,2,3,4,5,6]},{label:'Weekday',days:[0,1,2,3,4]},{label:'Weekend',days:[5,6]}].map(o=><TouchableOpacity key={o.label} style={[styles.quickChip,JSON.stringify(habitDays)===JSON.stringify(o.days)&&styles.quickChipActive]} onPress={()=>setHabitDays(o.days)}><Text style={[styles.quickChipText,JSON.stringify(habitDays)===JSON.stringify(o.days)&&styles.quickChipTextActive]}>{o.label}</Text></TouchableOpacity>)}</View>
        <View style={styles.weekdayRow}>{WEEKDAYS.map((d,i)=><TouchableOpacity key={d} style={[styles.weekdayChip,habitDays.includes(i)&&styles.weekdayChipActive]} onPress={()=>setHabitDays(p=>p.includes(i)?p.filter(x=>x!==i):[...p,i].sort())}><Text style={[styles.weekdayChipText,habitDays.includes(i)&&styles.weekdayChipTextActive]}>{d}</Text></TouchableOpacity>)}</View>
        <TouchableOpacity style={[styles.primaryButton,(!habitName.trim()||!habitDays.length)&&styles.addDisabled]} disabled={!habitName.trim()||!habitDays.length} onPress={saveHabit}><Text style={styles.primaryButtonText}>Save habit</Text></TouchableOpacity>
      </View></View>
    </Modal>

    <Modal visible={cycleModal} transparent animationType="slide" onRequestClose={()=>setCycleModal(false)}>
      <View style={styles.modalShade}><View style={styles.formModal}>
        <View style={styles.modalHead}><Text style={styles.modalTitle}>Period setup</Text><TouchableOpacity onPress={()=>setCycleModal(false)}><Text style={styles.closeText}>Close</Text></TouchableOpacity></View>
        <Text style={styles.fieldLabel}>START DATE</Text><TouchableOpacity style={styles.dateField} onPress={()=>setCycleDateField(cycleDateField==='start'?null:'start')}><Text style={styles.dateFieldText}>{dateLabel(cycleStart)}</Text><Text style={styles.link}>Choose</Text></TouchableOpacity>
        <Text style={styles.fieldLabel}>END DATE</Text><TouchableOpacity style={styles.dateField} onPress={()=>setCycleDateField(cycleDateField==='end'?null:'end')}><Text style={styles.dateFieldText}>{dateLabel(cycleEnd)}</Text><Text style={styles.link}>Choose</Text></TouchableOpacity>
        {cycleDateField?<View style={styles.inlinePicker}><View style={styles.monthNav}><TouchableOpacity style={styles.navButton} onPress={()=>setCyclePickerMonth(new Date(cyclePickerMonth.getFullYear(),cyclePickerMonth.getMonth()-1,1,12))}><Text style={styles.navText}>‹</Text></TouchableOpacity><Text style={styles.monthTitle}>{MONTHS[cyclePickerMonth.getMonth()]} {cyclePickerMonth.getFullYear()}</Text><TouchableOpacity style={styles.navButton} onPress={()=>setCyclePickerMonth(new Date(cyclePickerMonth.getFullYear(),cyclePickerMonth.getMonth()+1,1,12))}><Text style={styles.navText}>›</Text></TouchableOpacity></View><View style={styles.calendarGrid}>{WEEKDAYS.map(w=><Text key={w} style={styles.weekday}>{w}</Text>)}{Array.from({length:weekdayIndex(new Date(cyclePickerMonth.getFullYear(),cyclePickerMonth.getMonth(),1,12))},(_,i)=><View key={'pad'+i} style={styles.calendarCell}/>)}{Array.from({length:new Date(cyclePickerMonth.getFullYear(),cyclePickerMonth.getMonth()+1,0).getDate()},(_,i)=>{const n=i+1;const key=dateKey(new Date(cyclePickerMonth.getFullYear(),cyclePickerMonth.getMonth(),n,12));const chosen=key===(cycleDateField==='start'?cycleStart:cycleEnd);return <TouchableOpacity key={key} style={[styles.calendarCell,chosen&&styles.pickerSelected]} onPress={()=>{if(cycleDateField==='start')setCycleStart(key);else setCycleEnd(key);setCycleDateField(null);}}><Text style={[styles.calendarDay,chosen&&styles.pickerSelectedText]}>{n}</Text></TouchableOpacity>;})}</View></View>:null}
        <TouchableOpacity style={styles.primaryButton} onPress={saveCycle}><Text style={styles.primaryButtonText}>Save target</Text></TouchableOpacity>
        {cycle?<TouchableOpacity style={styles.clearCycle} onPress={()=>{setCycle(null);setCycleModal(false);}}><Text style={styles.clearCycleText}>Remove target</Text></TouchableOpacity>:null}
      </View></View>
    </Modal>
    

    <Modal visible={!!detailDate} transparent animationType="fade" onRequestClose={()=>setDetailDate(null)}>
      <View style={styles.modalShade}><View style={styles.detailModal}>
        <View style={styles.modalHead}><View><Text style={styles.modalTitle}>{detailDate?dayLabel(detailDate):''}</Text><Text style={styles.helper}>{detailDate?(()=>{const s=dayStats(detailDate);return s.done+' / '+s.total+' done';})():''}</Text></View><TouchableOpacity onPress={()=>setDetailDate(null)}><Text style={styles.closeText}>Close</Text></TouchableOpacity></View>
        {detailDate&&(()=>{const inPeriod=!!cycle&&detailDate>=cycle.start&&detailDate<=cycle.end;const its=[...tasks.filter(t=>t.date===detailDate).map(t=>({...t,kind:'task'})),...(inPeriod?habits.filter(h=>h.days.includes(weekdayIndex(fromKey(detailDate)))):[]).map(h=>({...h,kind:'habit'}))];return its.length?its.map(item=><TaskRow key={item.kind+item.id} item={item} completed={!!completions[detailDate+':'+item.id]} onToggle={()=>toggleItem(item,detailDate)} tag={item.kind==='habit'?'HABIT':''}/>):<Text style={styles.emptyText}>No tasks this day.</Text>;})()}
      </View></View>
    </Modal>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:COLORS.bg},flex:{flex:1},content:{paddingHorizontal:20,paddingTop:12,paddingBottom:12},
  topHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:22},
  eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:2,color:COLORS.blue,marginBottom:5},heading:{fontSize:28,fontWeight:'800',color:COLORS.navy,letterSpacing:-.7},subheading:{fontSize:12,color:COLORS.muted,marginTop:4},
  logoMark:{width:44,height:44,borderRadius:15,backgroundColor:'#DCEEFF',alignItems:'center',justifyContent:'center'},logoText:{fontSize:22,fontWeight:'900',color:COLORS.blue},
  card:{backgroundColor:COLORS.white,borderRadius:20,padding:17,marginBottom:20,borderWidth:1,borderColor:COLORS.line},cardTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:15},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.3,color:COLORS.muted},cardHeading:{fontSize:17,fontWeight:'800',color:COLORS.navy,marginTop:5},bigPercent:{fontSize:29,fontWeight:'900',color:COLORS.blue},progressTrack:{height:8,backgroundColor:'#EAF0F6',borderRadius:20,overflow:'hidden'},progressFill:{height:'100%',backgroundColor:COLORS.blue,borderRadius:20},helper:{fontSize:11,color:COLORS.muted,marginTop:9,lineHeight:16},taskList:{marginTop:12},emptyText:{fontSize:12,color:COLORS.muted,lineHeight:19,paddingVertical:8},
  sectionHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:11,marginTop:2},sectionTitle:{fontSize:18,fontWeight:'800',color:COLORS.navy},link:{fontSize:12,fontWeight:'800',color:COLORS.blue},
  rangeSwitch:{flexDirection:'row',backgroundColor:'#F1F5F9',borderRadius:12,padding:4,marginBottom:10},rangeChip:{flex:1,paddingVertical:9,alignItems:'center',borderRadius:9},rangeChipActive:{backgroundColor:COLORS.white,shadowColor:'#142D4E',shadowOpacity:.07,shadowRadius:4,shadowOffset:{width:0,height:2},elevation:1},rangeChipText:{fontSize:10,fontWeight:'800',color:COLORS.muted},rangeChipTextActive:{color:COLORS.blue},upcomingDate:{fontSize:9,fontWeight:'900',letterSpacing:1,color:COLORS.muted,paddingTop:12,paddingBottom:2},
  taskRow:{flexDirection:'row',alignItems:'center',paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#F0F3F7'},check:{width:22,height:22,borderRadius:7,borderWidth:1.5,borderColor:'#C6D2DF',alignItems:'center',justifyContent:'center',marginRight:11},checkDone:{backgroundColor:COLORS.green,borderColor:COLORS.green},checkMark:{fontSize:13,color:COLORS.white,fontWeight:'900'},taskWords:{flex:1},taskName:{fontSize:13,fontWeight:'700',color:COLORS.text},taskNameDone:{color:'#91A0AF',textDecorationLine:'line-through'},taskTag:{fontSize:8,fontWeight:'900',letterSpacing:.8,color:COLORS.cyan,marginTop:4},remove:{paddingHorizontal:8,paddingVertical:2},removeText:{fontSize:22,color:'#B8C3CE'},
  emptyTarget:{backgroundColor:COLORS.white,borderRadius:18,padding:15,flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:COLORS.line,marginBottom:20},targetIcon:{width:38,height:38,borderRadius:13,backgroundColor:COLORS.pale,alignItems:'center',justifyContent:'center',marginRight:11},targetIconText:{fontSize:25,color:COLORS.blue},emptyTargetTitle:{fontSize:14,fontWeight:'800',color:COLORS.navy},smallBlueButton:{backgroundColor:COLORS.blue,paddingHorizontal:13,paddingVertical:8,borderRadius:10},smallBlueText:{fontSize:11,fontWeight:'800',color:COLORS.white},
  subSectionHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:8},periodStats:{flexDirection:'row',alignItems:'center',marginTop:14,marginBottom:4},targetDivider:{height:1,backgroundColor:COLORS.line,marginVertical:16},statBox:{flex:1},statValue:{fontSize:23,fontWeight:'900',color:COLORS.navy},statLabel:{fontSize:9,color:COLORS.muted,marginTop:3},statDivider:{width:1,height:34,backgroundColor:COLORS.line,marginHorizontal:10},
  habitRow:{flexDirection:'row',alignItems:'center',paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#F0F3F7'},habitDot:{width:8,height:8,borderRadius:4,backgroundColor:COLORS.cyan,marginRight:12},
  inlinePicker:{backgroundColor:'#F7FAFD',borderRadius:14,padding:9,marginTop:10},monthNav:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:13},navButton:{width:32,height:32,borderRadius:10,backgroundColor:COLORS.pale,alignItems:'center',justifyContent:'center'},navText:{fontSize:24,color:COLORS.blue,lineHeight:27},monthTitle:{fontSize:14,fontWeight:'900',color:COLORS.navy},calendarGrid:{flexDirection:'row',flexWrap:'wrap'},weekday:{width:'14.2857%',textAlign:'center',fontSize:9,fontWeight:'900',color:COLORS.muted,paddingBottom:9},monthCell:{width:'14.2857%',height:53,alignItems:'center',justifyContent:'center',borderRadius:10,marginBottom:3},monthDay:{fontSize:12,fontWeight:'700',color:COLORS.text},monthRatio:{fontSize:9,color:COLORS.muted,marginTop:3},todayCell:{borderWidth:1.5,borderColor:COLORS.blue},todayText:{color:COLORS.blue,fontWeight:'900'},statusValue:{minWidth:30,paddingHorizontal:3,paddingVertical:2,borderRadius:5,marginTop:3,alignItems:'center'},statusComplete:{backgroundColor:'#DDF5EB'},statusIncomplete:{backgroundColor:'#FCE4E6'},statusFuture:{backgroundColor:'#E9EDF2'},statusValueText:{fontSize:8,fontWeight:'800',color:COLORS.text},outsideTaskDot:{width:4,height:4,borderRadius:2,backgroundColor:COLORS.muted,marginTop:6},legend:{flexDirection:'row',justifyContent:'space-around',alignItems:'center',marginTop:12},legendItem:{flexDirection:'row',alignItems:'center'},legendDot:{width:8,height:8,borderRadius:4,marginRight:5},legendText:{fontSize:9,color:COLORS.muted},bottomSpace:{height:12},
  resetArea:{alignItems:'center',paddingTop:4,paddingBottom:8},resetButton:{minWidth:130,borderWidth:1,borderColor:'#F0C9CD',backgroundColor:'#FFF8F8',paddingHorizontal:22,paddingVertical:11,borderRadius:12,alignItems:'center'},resetButtonText:{fontSize:11,fontWeight:'900',color:COLORS.red},resetHint:{fontSize:9,color:COLORS.muted,marginTop:7},
  addBar:{flexDirection:'row',alignItems:'center',backgroundColor:COLORS.white,paddingHorizontal:13,paddingVertical:9,borderTopWidth:1,borderTopColor:COLORS.line},addDate:{width:48,height:44,borderRadius:12,backgroundColor:COLORS.pale,alignItems:'center',justifyContent:'center',marginRight:10},addDateDay:{fontSize:16,fontWeight:'900',color:COLORS.blue},addDateMonth:{fontSize:8,color:COLORS.muted},addInput:{flex:1,height:44,fontSize:13,color:COLORS.text},addButton:{width:42,height:42,borderRadius:13,backgroundColor:COLORS.blue,alignItems:'center',justifyContent:'center',marginLeft:8},addDisabled:{opacity:.4},addButtonText:{fontSize:25,color:COLORS.white,lineHeight:29},
  modalShade:{flex:1,backgroundColor:'rgba(13,31,51,.42)',justifyContent:'center',padding:20},formModal:{backgroundColor:COLORS.white,borderRadius:22,padding:20},dateModal:{backgroundColor:COLORS.white,borderRadius:22,padding:18},detailModal:{backgroundColor:COLORS.white,borderRadius:22,padding:19,maxHeight:'78%'},modalHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:18},modalTitle:{fontSize:18,fontWeight:'900',color:COLORS.navy},closeText:{fontSize:12,fontWeight:'800',color:COLORS.blue},fieldLabel:{fontSize:9,fontWeight:'900',letterSpacing:1,color:COLORS.muted,marginTop:10,marginBottom:8},formInput:{height:46,borderRadius:12,borderWidth:1,borderColor:COLORS.line,paddingHorizontal:13,fontSize:13,color:COLORS.text},quickDays:{flexDirection:'row',gap:7,marginBottom:12},quickChip:{paddingHorizontal:12,paddingVertical:9,borderRadius:10,backgroundColor:'#F0F4F8'},quickChipActive:{backgroundColor:COLORS.pale,borderWidth:1,borderColor:'#B9DDF7'},quickChipText:{fontSize:10,fontWeight:'800',color:COLORS.muted},quickChipTextActive:{color:COLORS.blue},weekdayRow:{flexDirection:'row',justifyContent:'space-between'},weekdayChip:{width:37,height:37,borderRadius:11,backgroundColor:'#F0F4F8',alignItems:'center',justifyContent:'center'},weekdayChipActive:{backgroundColor:COLORS.blue},weekdayChipText:{fontSize:10,fontWeight:'800',color:COLORS.muted},weekdayChipTextActive:{color:COLORS.white},primaryButton:{height:48,borderRadius:13,backgroundColor:COLORS.blue,alignItems:'center',justifyContent:'center',marginTop:18},primaryButtonText:{fontSize:13,fontWeight:'900',color:COLORS.white},dateField:{height:46,borderRadius:12,borderWidth:1,borderColor:COLORS.line,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},dateFieldText:{fontSize:13,fontWeight:'700',color:COLORS.text},clearCycle:{alignItems:'center',padding:12},clearCycleText:{fontSize:12,fontWeight:'800',color:COLORS.red},
  calendarCell:{width:'14.2857%',height:42,alignItems:'center',justifyContent:'center',borderRadius:10},calendarDay:{fontSize:13,color:COLORS.text,fontWeight:'600'},pickerSelected:{backgroundColor:COLORS.blue},pickerSelectedText:{color:COLORS.white,fontWeight:'900'},todayButton:{marginTop:14,backgroundColor:COLORS.pale,borderRadius:11,padding:12,alignItems:'center'},todayButtonText:{fontSize:12,fontWeight:'800',color:COLORS.blue},
});