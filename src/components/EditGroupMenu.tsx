import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';

interface Props {
  visible: boolean;
  onClose: () => void;
  onEditMembers: () => void;
  onRename: () => void;
  onDelete: () => void;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export function EditGroupMenu({
  visible,
  onClose,
  onEditMembers,
  onRename,
  onDelete,
}: Props) {
  const slideAnim = React.useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: SCREEN_HEIGHT,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, slideAnim]);

  const handleOptionPress = (action: () => void) => {
    onClose();
    // Small delay to let the menu close before action
    setTimeout(action, 100);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.menu,
                { transform: [{ translateY: slideAnim }] },
              ]}
            >
              <View style={styles.handle} />

              <TouchableOpacity
                style={styles.option}
                onPress={() => handleOptionPress(onEditMembers)}
              >
                <Text style={styles.optionIcon}>👥</Text>
                <Text style={styles.optionText}>Edit Members</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.option}
                onPress={() => handleOptionPress(onRename)}
              >
                <Text style={styles.optionIcon}>✏️</Text>
                <Text style={styles.optionText}>Rename Group</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.option, styles.deleteOption]}
                onPress={() => handleOptionPress(onDelete)}
              >
                <Text style={styles.optionIcon}>🗑️</Text>
                <Text style={styles.deleteText}>Delete Group</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  menu: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingBottom: 34,
    paddingHorizontal: 16,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  optionIcon: {
    fontSize: 20,
    marginRight: 16,
  },
  optionText: {
    fontSize: 17,
    color: '#333',
  },
  deleteOption: {
    borderBottomWidth: 0,
  },
  deleteText: {
    fontSize: 17,
    color: '#d32f2f',
  },
  cancelButton: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 17,
    color: '#666',
    fontWeight: '500',
  },
});
