import { StyleSheet, View } from 'react-native';

const boards = ['#e4c9a7', '#edd6b8', '#e9ceac', '#f0dbbf', '#e7cba8', '#ecd4b5'];

export function Tabletop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {boards.map(color => (
        <View key={color} style={[styles.board, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

export const bookShadow = {
  shadowColor: '#50351f',
  shadowOpacity: 0.22,
  shadowOffset: { width: 2, height: 5 },
  shadowRadius: 7,
  elevation: 5,
};

const styles = StyleSheet.create({
  board: {
    flex: 1, borderTopWidth: 1, borderTopColor: '#ffffff40',
    borderBottomWidth: 1, borderBottomColor: '#80542c20',
  },
});
