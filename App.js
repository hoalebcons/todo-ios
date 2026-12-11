
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@my_tasks_v1';

const COLORS = {
  background: '#F7F7FC',
  white: '#FFFFFF',
  primary: '#6857E8',
  primaryLight: '#EEEBFF',
  text: '#202033',
  secondary: '#88889B',
  border: '#EEEEF4',
  green: '#27AE80',
  red: '#E56B76',
};

const TABS = ['Today', 'All', 'Completed'];

function formatDate() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

function TaskItem({ task, onToggle, onDelete }) {
  return (
    <View style={styles.taskCard}>
      <TouchableOpacity
        style={styles.taskMain}
        onPress={() => onToggle(task.id)}
        activeOpacity={0.7}
      >
        <View style={[styles.checkbox, task.completed && styles.checkboxDone]}>
          {task.completed && <Text style={styles.checkmark}>✓</Text>}
        </View>

        <View style={styles.taskContent}>
          <Text
            style={[styles.taskTitle, task.completed && styles.taskCompleted]}
          >
            {task.title}
          </Text>
          <Text style={styles.taskTime}>
            {task.createdAt
              ? new Date(task.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : ''}
          </Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => onDelete(task.id)}
        hitSlop={10}
      >
        <Text style={styles.deleteText}>×</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [activeTab, setActiveTab] = useState('Today');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTasks();
  }, []);

  useEffect(() => {
    if (!loading) {
      saveTasks();
    }
  }, [tasks, loading]);

  const loadTasks = async () => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        setTasks(JSON.parse(saved));
      }
    } catch (error) {
      Alert.alert('Error', 'Could not load your tasks.');
    } finally {
      setLoading(false);
    }
  };

  const saveTasks = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.log('Save error:', error);
    }
  };

  const addTask = () => {
    const title = input.trim();

    if (!title) return;

    const newTask = {
      id: `${Date.now()}-${Math.random()}`,
      title,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    setTasks((current) => [newTask, ...current]);
    setInput('');
  };

  const toggleTask = (id) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === id
          ? { ...task, completed: !task.completed }
          : task
      )
    );
  };

  const deleteTask = (id) => {
    setTasks((current) => current.filter((task) => task.id !== id));
  };

  const todayTasks = useMemo(() => {
    const today = new Date().toDateString();

    return tasks.filter(
      (task) => new Date(task.createdAt).toDateString() === today
    );
  }, [tasks]);

  const completedCount = todayTasks.filter((task) => task.completed).length;
  const totalToday = todayTasks.length;
  const progress = totalToday === 0 ? 0 : completedCount / totalToday;

  const visibleTasks = useMemo(() => {
    if (activeTab === 'Today') {
      return todayTasks;
    }

    if (activeTab === 'Completed') {
      return tasks.filter((task) => task.completed);
    }

    return tasks;
  }, [activeTab, tasks, todayTasks]);

  const emptyMessage = {
    Today: 'No tasks for today',
    All: 'Your task list is empty',
    Completed: 'No completed tasks yet',
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>MY WORKSPACE</Text>
            <Text style={styles.heading}>My Tasks</Text>
            <Text style={styles.date}>{formatDate()}</Text>
          </View>

          <View style={styles.avatar}>
            <Text style={styles.avatarText}>M</Text>
          </View>
        </View>

        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View>
              <Text style={styles.progressLabel}>DAILY PROGRESS</Text>
              <Text style={styles.progressTitle}>Keep it up!</Text>
            </View>

            <Text style={styles.progressPercent}>
              {Math.round(progress * 100)}%
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${progress * 100}%` },
              ]}
            />
          </View>

          <Text style={styles.progressCaption}>
            {completedCount} of {totalToday} tasks completed today
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your tasks</Text>
          <Text style={styles.taskCount}>{visibleTasks.length} tasks</Text>
        </View>

        <View style={styles.tabs}>
          {TABS.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.activeTab]}
              onPress={() => setActiveTab(tab)}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === tab && styles.activeTabText,
                ]}
              >
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <FlatList
          data={visibleTasks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TaskItem
              task={item}
              onToggle={toggleTask}
              onDelete={deleteTask}
            />
          )}
          contentContainerStyle={[
            styles.listContent,
            visibleTasks.length === 0 && styles.emptyList,
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            !loading ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>✦</Text>
                <Text style={styles.emptyTitle}>
                  {emptyMessage[activeTab]}
                </Text>
                <Text style={styles.emptySubtitle}>
                  Add a task and make today count.
                </Text>
              </View>
            ) : null
          }
        />

        <View style={styles.inputCard}>
          <TextInput
            style={styles.input}
            placeholder="What do you need to do?"
            placeholderTextColor="#A5A5B5"
            value={input}
            onChangeText={setInput}
            onSubmitEditing={addTask}
            returnKeyType="done"
            maxLength={120}
          />

          <TouchableOpacity
            style={[styles.addButton, !input.trim() && styles.addButtonDisabled]}
            onPress={addTask}
            disabled={!input.trim()}
          >
            <Text style={styles.addButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>ONE TASK AT A TIME.</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 26,
  },
  greeting: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    color: COLORS.primary,
    marginBottom: 7,
  },
  heading: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -1,
  },
  date: {
    fontSize: 13,
    color: COLORS.secondary,
    marginTop: 5,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 18,
  },
  progressCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 24,
    padding: 22,
    marginBottom: 28,
  },
  progressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  progressLabel: {
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: '800',
    color: '#D8D2FF',
  },
  progressTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.white,
    marginTop: 7,
  },
  progressPercent: {
    color: COLORS.white,
    fontSize: 30,
    fontWeight: '800',
  },
  progressTrack: {
    height: 7,
    borderRadius: 10,
    backgroundColor: '#9589F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.white,
    borderRadius: 10,
  },
  progressCaption: {
    color: '#E0DCFF',
    fontSize: 11,
    marginTop: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  taskCount: {
    color: COLORS.secondary,
    fontSize: 12,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#ECECF3',
    padding: 4,
    borderRadius: 14,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 11,
  },
  activeTab: {
    backgroundColor: COLORS.white,
  },
  tabText: {
    color: COLORS.secondary,
    fontSize: 12,
    fontWeight: '600',
  },
  activeTabText: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  listContent: {
    paddingBottom: 12,
  },
  emptyList: {
    flexGrow: 1,
  },
  taskCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    paddingHorizontal: 15,
    paddingVertical: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  taskMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 23,
    height: 23,
    borderRadius: 8,
    borderWidth: 1.6,
    borderColor: '#D5D4E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  checkboxDone: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },
  checkmark: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  taskCompleted: {
    color: '#A5A5B5',
    textDecorationLine: 'line-through',
  },
  taskTime: {
    fontSize: 10,
    color: COLORS.secondary,
    marginTop: 5,
  },
  deleteButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  deleteText: {
    fontSize: 25,
    color: '#B8B8C5',
    fontWeight: '300',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 45,
  },
  emptyIcon: {
    fontSize: 38,
    color: COLORS.primary,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  emptySubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 7,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 7,
    paddingLeft: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 8,
  },
  input: {
    flex: 1,
    height: 46,
    color: COLORS.text,
    fontSize: 13,
  },
  addButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: {
    opacity: 0.45,
  },
  addButtonText: {
    color: COLORS.white,
    fontSize: 27,
    lineHeight: 30,
    fontWeight: '400',
  },
  footer: {
    textAlign: 'center',
    color: '#B4B4C2',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 2,
    marginTop: 15,
    marginBottom: 10,
  },
});
